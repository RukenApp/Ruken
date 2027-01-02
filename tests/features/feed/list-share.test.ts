import { expect, test } from "bun:test";
import { append, emptyList, goRound, restored } from "../../../src/features/feed/item-list.ts";
import { destination, shareTargets, rememberPress, takePress } from "../../../src/features/feed/share.ts";
const clip = (round: number, id: string) => ({ id, key: `${round}~${id}` });

test("Fresh keeps stable entries across rounds and ignores replayed keys", () => {
  const round = (n: number) => ({ clips: [clip(n, "a"), clip(n, "b")], next: String(n + 1) });
  const first = append(emptyList<ReturnType<typeof clip>>(), round(0));
  const second = append(first, { clips: [...round(0).clips, ...round(1).clips], next: "2" });
  const third = append(second, round(2));
  expect(third.items.map(item => item.entryKey)).toEqual(["a", "b", "a#2", "b#2", "a#3", "b#3"]);
  expect(third.items.map(item => item.id)).toEqual(["a", "b", "a", "b", "a", "b"]);
  expect(third.end).toBe(false);
  expect(third.items[0]).toBe(first.items[0]);
  expect(first.items).toHaveLength(2);
  expect(first.counts.get("a")).toBe(1);
  expect(first.seenKeys.size).toBe(2);
});

test("adjacent games are skipped across pages unless only one is available", () => {
  const first = append(emptyList(), { clips: [clip(0, "a"), clip(1, "a")], next: "2" });
  expect(first.items.map(item => item.entryKey)).toEqual(["a", "a#2"]);
  const next = append(first, { clips: [clip(2, "a"), clip(2, "b"), clip(3, "b")], next: "3" });
  expect(next.items.slice(2).map(item => item.id)).toEqual(["b"]);
  const last = append(next, { clips: [clip(2, "a"), { id: "a" }, clip(3, "a")], next: null });
  expect(last.items.slice(3).map(item => item.entryKey)).toEqual(["a#3"]);
  expect(last.end).toBe(true);
});

test("Fresh stops after three consecutive empty pages or a null cursor", () => {
  const repeat = { clips: [clip(0, "a")], next: "x" };
  const first = append(emptyList(), repeat);
  const twice = append(append(first, repeat), repeat);
  expect(twice.end).toBe(false);
  expect(append(twice, repeat).end).toBe(true);
  expect(append(twice, { clips: [clip(1, "b")], next: "y" }).empty).toBe(0);
  expect(append(first, { clips: [clip(1, "a")], next: null }).end).toBe(true);
  expect(emptyList().items).toEqual([]);
});

test("a feed that has no more goes round its own clips again, each place with its own name", () => {
  const ends = (...ids: string[]) =>
    append(emptyList<ReturnType<typeof clip>>(), { clips: ids.map(id => clip(0, id)), next: null });
  const entries = (list: ReturnType<typeof ends>) => list.items.map(item => item.entryKey);

  // One game with one clip: the same clip comes again.
  const one = ends("a");
  const twice = goRound(one, one.items);
  expect(entries(goRound(twice, twice.items))).toEqual(["a", "a#2", "a#3"]);
  expect(twice.items[0]).toBe(one.items[0]!);

  // A round holds each clip once, however many rounds came before, and never starts with the clip just seen.
  const many = ends("a", "b", "c");
  const second = goRound(many, many.items);
  expect(entries(goRound(second, second.items))).toEqual(["a", "b", "c", "a#2", "b#2", "c#2", "a#3", "b#3", "c#3"]);
  const back = append(emptyList<ReturnType<typeof clip>>(), {
    clips: [clip(0, "a"), clip(0, "b"), clip(1, "a")],
    next: null,
  });
  expect(
    goRound(back, back.items)
      .items.slice(3)
      .map(item => item.id),
  ).toEqual(["b", "a"]);

  // A hidden game stays away, and with nothing to show nothing is added.
  expect(entries(goRound(many, many.items.slice(1)))).toEqual(["a", "b", "c", "b#2", "c#2"]);
  expect(goRound(many, [])).toBe(many);

  // Back restores the list from its items, and no place is lost.
  const left = restored(second.items, second);
  expect(entries(left)).toEqual(entries(second));
  expect(entries(goRound(left, left.items)).slice(6)).toEqual(["a#3", "b#3", "c#3"]);
});

test("Back keeps every place where it was, also where hiding a game left the same clip twice in a row", () => {
  const rounds = append(emptyList<ReturnType<typeof clip>>(), {
    clips: [clip(0, "a"), clip(0, "b"), clip(0, "c"), clip(1, "b"), clip(1, "a"), clip(1, "c")],
    next: "more",
  });
  const shown = rounds.items.filter(item => item.id !== "c");
  const left = restored(shown, rounds);
  expect(left.items.map(item => item.id)).toEqual(["a", "b", "b", "a"]);
  expect(left.next).toBe("more");

  // What comes after has names of its own, from the server and from going round, and a second Back loses nothing either.
  const more = append(left, { clips: [clip(1, "a"), clip(2, "b"), clip(2, "a")], next: null });
  const round = goRound(more, more.items);
  const names = round.items.map(item => item.entryKey);
  expect(names).toHaveLength(8);
  expect(new Set(names).size).toBe(8);
  expect(restored(round.items, round).items.map(item => item.entryKey)).toEqual(names);
});

test("share targets encode the game and consume a pending press once", () => {
  const targets = shareTargets("Play A & B on Ruken", "https://example.org/g/a");
  expect(decodeURIComponent(targets.text)).toContain("Play A & B on Ruken https://example.org/g/a");
  expect(targets.instagram).toEndWith("/direct/inbox/");
  expect(targets.x).toContain("A%20%26%20B");
  expect(targets.whatsapp).toContain("wa.me");
  rememberPress("a", "play", "/g/a");
  expect(takePress()).toEqual({ game: "a", kind: "play", address: "/g/a" });
  expect(takePress()).toBeNull();
});

test("Fresh keeps the marked clip and later games across rounds", () => {
  const first = append(emptyList(), { clips: [clip(0, "a")], next: "x" });
  const page = { clips: [clip(0, "b"), clip(1, "a"), clip(1, "b")], caughtUp: "1~a" };
  const more = append(first, { ...page, next: "y" });
  expect(more.items.map(item => item.entryKey)).toEqual(["a", "b", "a#2", "b#2"]);
  expect(more.end).toBe(false);
  const last = append(first, { ...page, next: null });
  expect(last.items).toEqual(more.items);
  expect(last.end).toBe(true);
  expect(append(last, { clips: [], next: null })).toBe(last);
});

test("Fresh loops a single game past the caught-up marker", () => {
  const list = append(emptyList(), {
    clips: [clip(0, "a"), clip(1, "a"), clip(2, "a")],
    caughtUp: "1~a",
    next: "3",
  });
  expect(list.items.map(item => item.entryKey)).toEqual(["a", "a#2", "a#3"]);
  expect(list.end).toBe(false);
});

test("account links continue Play once and discard presses from another page", () => {
  rememberPress("test-orbit-hop", "play", "/feed");
  expect(destination("/feed")).toBe("/play/test-orbit-hop");
  expect(destination("/feed")).toBe("/feed");
  rememberPress("someone", "follow", "/search?q=someone");
  expect(destination("/feed/followed")).toBe("/feed/followed");
  rememberPress("test-orbit-hop", "save", "/g/test-orbit-hop");
  expect(destination("/g/test-orbit-hop")).toBe("/g/test-orbit-hop");
  expect(takePress()).toEqual({ game: "test-orbit-hop", kind: "save", address: "/g/test-orbit-hop" });
  expect(takePress()).toBeNull();
});

test("a signed-out Play carries its clip once, and a Save returns to that post", () => {
  rememberPress("orbit", "play", "/feed", "clip");
  expect(destination("/feed")).toBe("/play/orbit?from=clip");
  expect(takePress()).toBeNull();
  rememberPress("orbit", "save", "/feed", "clip");
  expect(destination("/feed")).toBe("/c/clip");
  expect(takePress()).toEqual({ game: "orbit", kind: "save", address: "/c/clip", post: "clip" });
});

test("a signed-out Play says that the feed brought them, where that is counted", () => {
  for (const [post, address] of [
    [undefined, "/play/orbit?by=feed"],
    ["clip", "/play/orbit?from=clip&by=feed"],
  ] as const) {
    rememberPress("orbit", "play", "/feed", post);
    expect(destination("/feed", true)).toBe(address);
  }
});

test("You returns to /me once, only on the page where it was pressed", () => {
  rememberPress("", "you", "/feed?tab=fresh");
  expect(destination("/feed?tab=fresh")).toBe("/me");
  expect(destination("/feed?tab=fresh")).toBe("/feed?tab=fresh");
  rememberPress("", "you", "/feed");
  expect(destination("/feed/followed")).toBe("/feed/followed");
});
