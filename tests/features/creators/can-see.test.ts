import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import type { Gate } from "../../../src/features/creators/gates.ts";
import * as limits from "../../../src/features/creators/limits.ts";
import type { PostState } from "../../../src/features/creators/ports.ts";
import * as states from "../../../src/features/creators/states.ts";
import { TestClock } from "../../support/test-clock.ts";

const { afterLock, canSee, factsOf, harmHides, hiddenBy, mayMove, MOVES } = states;
type Facts = states.PostFacts;
type Rows = states.PostRows;
/** `open`: the gates that are open that day on ruken.io. */
type Change = Partial<Omit<Rows, "creator" | "game">> & {
  creator?: Partial<Rows["creator"]>;
  game?: Partial<Rows["game"]>;
  open?: Gate[];
};
type Why = ReturnType<typeof hiddenBy>;

const sql = readFileSync("prisma/migrations/20261227090000_slice10a_clips/migration.sql", "utf8");

const now = new TestClock("2027-06-01T12:00:00Z"),
  ago = (ms: number) => new Date(now.epochMs() - ms);
/** A post that everybody can see, but for what a test changes. */
function post({ creator, game, open = ["uploads", "young", "streams"], ...change }: Change = {}): Facts {
  const kind = change.kind ?? "clip",
    clip = kind === "clip",
    day = (one: Gate) => (open.includes(one) ? "2027-06-01" : null);
  return factsOf(
    { auth: { production: true } },
    {
      id: "post",
      kind,
      state: clip ? "shown" : "live",
      gone: false,
      round: clip ? 2 : null,
      seenAt: clip ? null : ago(60_000),
      encoded: clip,
      harm: [],
      reported: false,
      switchedOff: false,
      ...change,
      creator: { id: "creator", ageBand: "adult", here: true, stopped: false, ...creator },
      game: { makerId: "maker", ageRating: "age_3", out: true, takesPosts: true, apart: false, ...game },
    },
    now,
    {
      uploads: day("uploads"),
      young: day("young"),
      streams: day("streams"),
      playerHere: null,
      brings: null,
      pool: null,
      peopleLook: null,
    },
  );
}
const person = (
  userId = "viewer",
  more: Partial<states.Person> = {},
  limited: Partial<Record<"apart" | "muted" | "restrictedBy", string[]>> = {},
): states.Person => ({
  userId,
  ageBand: "adult",
  ...more,
  apart: { apart: new Set(limited.apart), muted: new Set(limited.muted), restrictedBy: new Set(limited.restrictedBy) },
});
type Eyes = ("anyone" | "creator" | "staff" | null)[];
/** Whether a member, a visitor, its creator and staff with a report of it see a post, and as whom. */
const who = (one: Facts): Eyes =>
  [
    canSee(person(), one),
    canSee(null, one),
    canSee(person("creator"), one),
    canSee("reports", { ...one, reported: true }),
  ].map(seen => seen?.as ?? null);
const everybody: Eyes = ["anyone", "anyone", "creator", "staff"],
  theirs: Eyes = [null, null, "creator", "staff"],
  nobody: Eyes = [null, null, null, null];
const harm = [{ last: null, again: false }];

describe("who sees a post", () => {
  it("shows only one that is up, and its creator every one but a deleted one", () => {
    const up: PostState[] = ["shown", "live", "ended"];
    for (const kind of ["clip", "stream"] as const)
      for (const state of Object.keys(MOVES[kind]) as PostState[]) {
        const wanted: Eyes = up.includes(state)
          ? everybody
          : state === "locked"
            ? [null, null, "creator", null]
            : theirs;
        expect(who(post({ kind, state })), `${kind} ${state}`).toEqual(wanted);
      }
    expect(who(post({ state: "deleted" }))).toEqual(nobody);
  });

  it("shows staff nothing that nobody reported", () => {
    expect(canSee("reports", post())).toBeNull();
    expect(canSee("reports", post({ kind: "stream" }))).toBeNull();
  });

  it("tells the creator of a locked one only that we are checking it: no file and no reason, whatever is so", () => {
    for (const kind of ["clip", "stream"] as const) {
      const told = canSee(person("creator"), post({ kind, state: "locked" }));
      expect(told, kind).toMatchObject({ state: "checking", hidden: null, files: null, round: null });
      for (const change of [
        { encoded: false },
        { harm, reported: true },
        { game: { apart: true } },
        { creator: { stopped: true } },
        { switchedOff: true },
      ])
        expect(
          canSee(person("creator"), post({ kind, state: "locked", ...change })),
          `${kind} ${JSON.stringify(change)}`,
        ).toEqual(told);
    }
    expect(canSee(person("creator"), post({ state: "waiting" }))).toMatchObject({ state: "waiting", files: "asked" });
  });

  it("shows nobody one that its creator deleted while it was locked, and no stream of theirs afterwards", () => {
    expect(who(post({ state: "locked", gone: true }))).toEqual(nobody);
    for (const state of ["locked", "ended", "taken_down"] as const)
      expect(who(post({ kind: "stream", state, gone: true })), state).toEqual(nobody);
  });

  it("shows nobody a post whose gate is shut, its creator among them, whatever other gate is open", () => {
    expect(who(post({ open: ["young", "streams"] }))).toEqual(nobody);
    expect(who(post({ kind: "stream", open: ["uploads", "young"] }))).toEqual(nobody);
    for (const kind of ["clip", "stream"] as const) expect(who(post({ kind, open: [] })), kind).toEqual(nobody);
  });

  it("calls a stream over once it wasn't seen on the air for 5 minutes, though nobody ended it", () => {
    const state = (seenAt: Date | null) =>
      [person(), person("creator")].map(asker => canSee(asker, post({ kind: "stream", seenAt }))?.state);
    expect(state(ago(0))).toEqual(["live", "live"]);
    expect(state(ago(limits.LIVE_FOR_MS))).toEqual(["live", "live"]);
    expect(state(ago(limits.LIVE_FOR_MS + 1))).toEqual(["ended", "ended"]);
    expect(state(null)).toEqual(["ended", "ended"]);
    expect(canSee(person("creator"), post({ kind: "stream", state: "taken_down", seenAt: null }))).toMatchObject({
      state: "taken_down",
    });
  });

  it("hides one that is up for each reason, from everybody but its creator and staff", () => {
    const both: [Why, Change][] = [
      ["harm", { harm }],
      ["creator", { creator: { here: false } }],
      ["game", { game: { out: false } }],
      ["maker_off", { game: { takesPosts: false } }],
      ["apart", { game: { apart: true } }],
      ["age", { creator: { ageBand: "under16" }, game: { ageRating: "age_16" } }],
    ];
    for (const kind of ["clip", "stream"] as const)
      for (const [why, change] of [
        ...both,
        ...(kind === "clip"
          ? ([
              ["sizes", { encoded: false }],
              ["young", { open: ["uploads", "streams"], creator: { ageBand: "under18" } }],
            ] as [Why, Change][])
          : // A stream by somebody under 18 stays hidden, also once they can post clips.
            ([
              ["stopped", { creator: { stopped: true } }],
              ["switch", { switchedOff: true }],
              ["young", { creator: { ageBand: "under18" } }],
            ] as [Why, Change][])),
      ]) {
        const one = post({ ...change, kind }),
          wanted = why === "age" && kind === "stream" ? "young" : why;
        expect(hiddenBy(one), `${kind} ${why}`).toBe(wanted);
        expect(who(one), `${kind} ${why}`).toEqual(theirs);
        expect(canSee(person("creator"), one)).toMatchObject({
          hidden: wanted && ["maker_off", "apart", "age"].includes(wanted) ? "game" : wanted,
        });
      }
    // What is only for streams never hides a clip.
    expect(who(post({ creator: { stopped: true }, switchedOff: true }))).toEqual(everybody);
    expect(who(post({ kind: "stream" }))).toEqual(everybody);
  });

  it("answers a creator the same when their maker blocked them, takes no posts or took the game off, so a block tells them nothing", () => {
    for (const kind of ["clip", "stream"] as const)
      for (const asker of [person("creator"), "reports"] as const) {
        const told = canSee(asker, post({ kind, reported: true, game: { out: false } }));
        expect(told).toMatchObject({ hidden: "game" });
        for (const game of [{ apart: true }, { takesPosts: false }, { apart: true, takesPosts: false }])
          expect(canSee(asker, post({ kind, reported: true, game })), kind).toEqual(told);
      }
  });

  it("goes by the viewer's age against the game's", () => {
    const sees = (ageRating: Facts["game"]["ageRating"]) =>
      [...(["under16", "under18", "adult"] as const).map(ageBand => person("viewer", { ageBand })), null].map(
        asker => !!canSee(asker, post({ game: { ageRating } })),
      );
    expect([sees("age_12"), sees("age_16"), sees("age_18")]).toEqual([
      [true, true, true, true],
      [false, true, true, true],
      [false, false, true, false],
    ]);
  });

  it("isn't there once they and its creator, or they and the game's maker, blocked each other. One they muted says so", () => {
    for (const other of ["creator", "maker"])
      for (const kind of ["clip", "stream"] as const) {
        expect(canSee(person("viewer", {}, { apart: [other] }), post({ kind })), other).toBeNull();
        expect(canSee(person("viewer", {}, { muted: [other] }), post({ kind })), other).toMatchObject({
          as: "anyone",
          muted: true,
        });
      }
    // A limit on somebody else, or one that they put on this viewer, changes nothing here.
    expect(
      canSee(person("viewer", {}, { apart: ["other"], muted: ["other"], restrictedBy: ["creator"] }), post()),
    ).toMatchObject({ as: "anyone", muted: false });
  });

  it("names nobody under 18 beyond their nickname, whoever looks", () => {
    for (const asker of [person(), null, "reports"] as const) {
      expect(canSee(asker, post({ reported: true, creator: { ageBand: "under18" } }))).toMatchObject({
        nicknameOnly: true,
      });
      expect(canSee(asker, post({ reported: true }))).toMatchObject({ nicknameOnly: false });
    }
  });

  it("signs a file's address only for a clip that others can see", () => {
    const files = (asker: states.Asker, change: Change) => canSee(asker, post({ reported: true, ...change }))?.files;
    expect([files(person(), {}), files(null, {}), files(person("creator"), {})]).toEqual([
      "signed",
      "signed",
      "signed",
    ]);
    expect([
      files("reports", {}),
      files(person("creator"), { state: "sent_back" }),
      files(person("creator"), { game: { takesPosts: false } }),
    ]).toEqual(["asked", "asked", "asked"]);
    expect([files(person(), { kind: "stream" }), files(person("creator"), { kind: "stream" })]).toEqual([null, null]);
  });

  it("names the clip that is here with its files, and has neither for a draft with no file yet", () => {
    expect(canSee(null, post({ round: 3 }))).toMatchObject({ files: "signed", round: 3 });
    expect(canSee(person("creator"), post({ state: "draft", round: 1 }))).toMatchObject({ files: "asked", round: 1 });
    expect(canSee(person("creator"), post({ state: "draft", round: null }))).toMatchObject({
      state: "draft",
      files: null,
      round: null,
    });
  });
});

it("hides for a report that says harm to a child until a person has answered, once for a post, and not for somebody whose last one was wrong", () => {
  expect(harmHides([])).toBe(false);
  for (const last of [null, "taken_down", "locked"] as const)
    expect(harmHides([{ last, again: false }]), String(last)).toBe(true);
  const wrong = { last: "left_up", again: false } as const,
    second = { last: null, again: true };
  expect(harmHides([wrong, wrong, second])).toBe(false);
  expect(harmHides([wrong, { last: null, again: false }])).toBe(true);
});

describe("the moves of a post", () => {
  it("are the ones that the database allows", () => {
    const list = /guard_forward_only\('CreatorPost',([\s\S]*?)'why sentAt/.exec(sql)![1]!;
    const moves = Object.values(MOVES).flatMap(from =>
      Object.entries(from).flatMap(([one, to = []]) => to.map(next => `${one}>${next}`)),
    );
    expect([...new Set(moves)].sort()).toEqual([...list.matchAll(/\w+>\w+/g)].map(([move]) => move).sort());
    expect([
      mayMove("clip", "shown", "taken_down"),
      mayMove("clip", "deleted", "locked"),
      mayMove("stream", "taken_down", "live"),
      mayMove("stream", "ended", "deleted"),
    ]).toEqual([true, false, false, false]);
  });

  it("lead a locked one back to what it was, and only one with no answer yet goes by the rest of its look", () => {
    const shownAt = new Date("2027-06-01T00:00:00Z"),
      clip = { kind: "clip", why: null, shownAt: null, gone: false } as const,
      stream = { ...clip, kind: "stream", shownAt } as const;
    for (const [one, rest, to] of [
      [{ ...clip, shownAt }, "sent_back", "shown"],
      [{ ...clip, shownAt, why: "copied" }, "shown", "taken_down"],
      [{ ...clip, why: "unsure" }, "shown", "sent_back"],
      [clip, "shown", "shown"],
      [clip, "sent_back", "sent_back"],
      [{ ...clip, shownAt, gone: true }, "shown", "deleted"],
      [stream, "shown", "ended"],
      [{ ...stream, why: "other" }, "shown", "taken_down"],
      [{ ...stream, gone: true }, "shown", "ended"],
    ] as const) {
      expect(afterLock(one, rest), JSON.stringify(one)).toBe(to);
      expect(mayMove(one.kind, "locked", to)).toBe(true);
    }
  });
});

it("keeps its words and numbers as the database takes them", () => {
  const { LOOK_WHY, PERSON_WHY, POST_REPORTS, CLOSED_AS, CLIP_FAILED, NOTICE_KINDS } = states;
  for (const word of [...LOOK_WHY, ...PERSON_WHY, ...POST_REPORTS, ...CLOSED_AS, ...CLIP_FAILED, ...NOTICE_KINDS])
    expect(word).toMatch(/^[a-z][a-z_]{1,31}$/);
  expect(sql).toContain(`"bytes" BETWEEN 1 AND ${limits.CLIP_BYTES}`);
  expect(sql).toContain(`"durationMs" BETWEEN ${limits.CLIP_LEAST_MS} AND ${limits.CLIP_MOST_MS}`);
  expect(sql).toContain(`char_length("says") BETWEEN 1 AND ${limits.SAYS_MOST}`);
});
