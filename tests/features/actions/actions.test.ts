import { expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { fingerprint } from "../../../src/features/actions/fingerprint.ts";
import { clipMarks, mark } from "../../../src/features/actions/marks.ts";
import { readTaste, tasteRows, valueOf } from "../../../src/features/actions/taste.ts";
import { canWishlist } from "../../../src/features/actions/wishlist.ts";
import { send } from "../../../src/features/actions/actions.browser.ts";
import { totals } from "../../../src/features/play/played.ts";

const game = { id: "g", makerUserId: "m", genres: ["puzzle", "cards"], moods: ["cute"], releasedAt: null };

it("hashes kind, resolved ids and canonical fields including text, with unambiguous boundaries", async () => {
  const fields = { postId: "p", body: { text: "hello", stars: 3 } };
  const hash = await fingerprint("review", fields);
  expect(hash).toBe(
    createHash("sha256").update('["review",{"body":{"stars":3,"text":"hello"},"postId":"p"}]').digest("hex"),
  );
  expect(await fingerprint("review", { body: { stars: 3, text: "hello" }, postId: "p" })).toBe(hash);
  expect(await fingerprint("answer", fields)).not.toBe(hash);
  expect(await fingerprint("review", { ...fields, postId: "q" })).not.toBe(hash);
  expect(await fingerprint("review", { ...fields, body: { stars: 3, text: "hello " } })).not.toBe(hash);
  expect(await fingerprint("send", ["a", "bc"])).not.toBe(await fingerprint("send", ["ab", "c"]));
});

it("resolves a mark before saving and keeps personal flags separate from totals", async () => {
  const viewer = { userId: "m", ageBand: "adult" } as const;
  const saved: unknown[] = [];
  const repo = {
    game: async () => game,
    maker: async () => null,
    save: async (...args: unknown[]) => {
      saved.push(args);
      return { result: { on: true, count: 1 } };
    },
  };
  await mark(repo, viewer, "key", "game", "like", true);
  expect(saved).toEqual([[viewer, "key", { kind: "mark", gameId: "g", mark: "like", on: true }]]);
  expect(await mark({ ...repo, game: async () => null }, viewer, "key", "hidden", "save", false)).toBe(404);
  expect(saved).toHaveLength(1);
  const rows = clipMarks([game, { id: "h" }], new Map([["g", { likes: 3, saves: 1, reposts: 1 }]]), [
    { gameId: "g", kind: "save" },
    { gameId: "g", kind: "repost" },
  ]);
  expect(rows.get("g")).toEqual({ likes: 3, saves: 1, reposts: 1, liked: false, saved: true, reposted: true });
  expect(rows.get("h")).toMatchObject({ likes: 0, liked: false, saved: false, reposted: false });
});

it("only accepts the game's address and a pick, and uses the first genre and mood", () => {
  const input = { game: "fox", kind: "genre", direction: "more" } as const;
  expect(readTaste(input)).toEqual(input);
  for (const extra of [{ game: "a\0b" }, { value: "cards" }, { kind: "name" }, { direction: "both" }])
    expect(readTaste({ ...input, ...extra })).toBeNull();
  expect(valueOf(game, "maker")).toBe("m");
  expect(valueOf(game, "game")).toBe("g");
  expect(tasteRows(game, [{ kind: "genre", value: "puzzle", direction: "less" }]).slice(2)).toEqual([
    { kind: "genre", label: "Puzzle", direction: "less" },
    { kind: "mood", label: "Cute", direction: "none" },
  ]);
  expect(tasteRows({ ...game, moods: [] }, [])).toHaveLength(3);
});

it("stops wishlist additions at release and still accepts removals", () => {
  expect(canWishlist(new Date(1), new Date(0), true)).toBe(true);
  expect(canWishlist(new Date(1), new Date(1), true)).toBe(false);
  expect(canWishlist(new Date(1), new Date(2), false)).toBe(true);
  expect(canWishlist(null, new Date(1), true)).toBe(false);
});

it("counts attentive gaps and sums fractions across sessions before rounding", () => {
  const session = {
    gameId: "g",
    startedAt: new Date(0),
    basis: "playtest" as const,
    beats: [
      { receivedAt: new Date(100000), attentive: true },
      { receivedAt: new Date(500), attentive: true },
    ],
  };
  expect(
    totals([
      session,
      { ...session, basis: "own_game" },
      { ...session, basis: "staff" },
      session,
      { ...session, gameId: "h", startedAt: new Date(1), basis: "member" },
    ]),
  ).toEqual([
    { gameId: "h", seconds: 45, playtestOnly: false, lastPlayed: new Date(1) },
    { gameId: "g", seconds: 91, playtestOnly: true, lastPlayed: new Date(0) },
  ]);
});

it("adds the key and JSON header independently", async () => {
  const requests: Request[] = [];
  const request = ((path: string, init: RequestInit) => {
    requests.push(new Request("https://example.test" + path, init));
    return Promise.resolve(new Response());
  }) as typeof fetch;
  await send("/chip", { method: "DELETE", id: "key" }, request);
  await send("/undo", { method: "POST" }, request);
  await send("/like", { method: "PUT", id: "key", body: { on: true } }, request);
  expect(requests.map(r => [r.headers.get("Idempotency-Key"), r.headers.get("content-type")])).toEqual([
    ["key", null],
    [null, null],
    ["key", "application/json"],
  ]);
  expect(requests[0]!.body).toBeNull();
  expect(await requests[2]!.json()).toEqual({ on: true });
});
