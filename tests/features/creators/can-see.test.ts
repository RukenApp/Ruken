import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import * as limits from "../../../src/features/creators/limits.ts";
import type { Hidden, PostState } from "../../../src/features/creators/ports.ts";
import * as states from "../../../src/features/creators/states.ts";

const { afterLock, canSee, harmHides, hiddenBy, mayMove, MOVES } = states;
type Facts = states.PostFacts;
type Change = Partial<Omit<Facts, "creator" | "game">> & { creator?: Partial<Facts["creator"]>; game?: Partial<Facts["game"]> };

const sql = readFileSync("prisma/migrations/20261227090000_slice10a_clips/migration.sql", "utf8");

/** A post that everybody can see, but for what a test changes. */
function post({ creator, game, ...change }: Change = {}): Facts {
  const kind = change.kind ?? "clip";
  return {
    id: "post", kind, state: kind === "clip" ? "shown" : "live", open: true, gone: false, encoded: kind === "clip", harm: [], reported: false,
    switchedOff: false, young: true, ...change,
    creator: { id: "creator", ageBand: "adult", here: true, stopped: false, ...creator },
    game: { makerId: "maker", ageRating: "age_3", out: true, takesPosts: true, apart: false, ...game },
  };
}
const person = (userId = "viewer", more: Partial<states.Person> = {}, limited: Partial<Record<"apart" | "muted" | "restrictedBy", string[]>> = {}): states.Person => ({
  userId, ageBand: "adult", ...more, apart: { apart: new Set(limited.apart), muted: new Set(limited.muted), restrictedBy: new Set(limited.restrictedBy) },
});
type Eyes = ("anyone" | "creator" | "staff" | null)[];
/** Whether a member, a visitor, its creator and staff with a report of it see a post, and as whom. */
const who = (one: Facts): Eyes => [canSee(person(), one), canSee(null, one), canSee(person("creator"), one), canSee("reports", { ...one, reported: true })].map(seen => seen?.as ?? null);
const everybody: Eyes = ["anyone", "anyone", "creator", "staff"], theirs: Eyes = [null, null, "creator", "staff"], nobody: Eyes = [null, null, null, null];

describe("who sees a post", () => {
  it("shows only one that is up, and its creator every one but a deleted one", () => {
    const up: PostState[] = ["shown", "live", "ended"];
    for (const kind of ["clip", "stream"] as const) for (const state of Object.keys(MOVES[kind]) as PostState[]) {
      const wanted: Eyes = up.includes(state) ? everybody : state === "locked" ? [null, null, "creator", null] : theirs;
      expect(who(post({ kind, state })), `${kind} ${state}`).toEqual(wanted);
    }
    expect(who(post({ state: "deleted" }))).toEqual(nobody);
  });

  it("shows staff nothing that nobody reported", () => {
    expect(canSee("reports", post())).toBeNull();
    expect(canSee("reports", post({ kind: "stream" }))).toBeNull();
  });

  it("tells the creator of a locked one only that we are checking it, with no file", () => {
    expect(canSee(person("creator"), post({ state: "locked" }))).toMatchObject({ state: "checking", files: null, hidden: null });
    expect(canSee(person("creator"), post({ state: "waiting" }))).toMatchObject({ state: "waiting", files: "asked" });
  });

  it("shows nobody one that its creator deleted while it was locked, and no stream of theirs afterwards", () => {
    expect(who(post({ state: "locked", gone: true }))).toEqual(nobody);
    for (const state of ["locked", "ended", "taken_down"] as const) expect(who(post({ kind: "stream", state, gone: true })), state).toEqual(nobody);
  });

  it("shows nobody a post whose gate is shut, its creator among them", () => {
    for (const kind of ["clip", "stream"] as const) expect(who(post({ kind, open: false }))).toEqual(nobody);
  });

  it("hides one that is up for each reason, from everybody but its creator and staff", () => {
    const harm = [{ last: null, again: false }];
    const both: [Hidden, Change][] = [
      ["harm", { harm }], ["creator", { creator: { here: false } }], ["game", { game: { out: false } }], ["maker_off", { game: { takesPosts: false } }],
      ["apart", { game: { apart: true } }], ["age", { creator: { ageBand: "under16" }, game: { ageRating: "age_16" } }],
    ];
    for (const kind of ["clip", "stream"] as const) for (const [why, change] of [...both,
      ...kind === "clip" ? [["sizes", { encoded: false }], ["young", { young: false, creator: { ageBand: "under18" } }]] as [Hidden, Change][]
        // A stream by somebody under 18 stays hidden, also once they can post clips.
        : [["stopped", { creator: { stopped: true } }], ["switch", { switchedOff: true }], ["young", { creator: { ageBand: "under18" } }]] as [Hidden, Change][],
    ]) {
      const one = post({ ...change, kind }), wanted = why === "age" && kind === "stream" ? "young" : why;
      expect(hiddenBy(one), `${kind} ${why}`).toBe(wanted);
      expect(who(one), `${kind} ${why}`).toEqual(theirs);
      expect(canSee(person("creator"), one)).toMatchObject({ hidden: wanted });
    }
    // What is only for streams never hides a clip.
    expect(who(post({ creator: { stopped: true }, switchedOff: true }))).toEqual(everybody);
    expect(who(post({ kind: "stream" }))).toEqual(everybody);
  });

  it("goes by the viewer's age against the game's", () => {
    const sees = (ageRating: Facts["game"]["ageRating"]) => [...(["under16", "under18", "adult"] as const).map(ageBand => person("viewer", { ageBand })), null]
      .map(asker => !!canSee(asker, post({ game: { ageRating } })));
    expect([sees("age_12"), sees("age_16"), sees("age_18")]).toEqual([[true, true, true, true], [false, true, true, true], [false, false, true, false]]);
  });

  it("isn't there once they and its creator, or they and the game's maker, blocked each other. One they muted says so", () => {
    for (const other of ["creator", "maker"]) for (const kind of ["clip", "stream"] as const) {
      expect(canSee(person("viewer", {}, { apart: [other] }), post({ kind })), other).toBeNull();
      expect(canSee(person("viewer", {}, { muted: [other] }), post({ kind })), other).toMatchObject({ as: "anyone", muted: true });
    }
    // A limit on somebody else, or one that they put on this viewer, changes nothing here.
    expect(canSee(person("viewer", {}, { apart: ["other"], muted: ["other"], restrictedBy: ["creator"] }), post())).toMatchObject({ as: "anyone", muted: false });
  });

  it("names nobody under 18 beyond their nickname, whoever looks", () => {
    for (const asker of [person(), null, "reports"] as const) {
      expect(canSee(asker, post({ reported: true, creator: { ageBand: "under18" } }))).toMatchObject({ nicknameOnly: true });
      expect(canSee(asker, post({ reported: true }))).toMatchObject({ nicknameOnly: false });
    }
  });

  it("signs a file's address only for a clip that others can see", () => {
    const files = (asker: states.Asker, change: Change) => canSee(asker, post({ reported: true, ...change }))?.files;
    expect([files(person(), {}), files(null, {}), files(person("creator"), {})]).toEqual(["signed", "signed", "signed"]);
    expect([files("reports", {}), files(person("creator"), { state: "sent_back" }), files(person("creator"), { game: { takesPosts: false } })]).toEqual(["asked", "asked", "asked"]);
    expect([files(person(), { kind: "stream" }), files(person("creator"), { kind: "stream" })]).toEqual([null, null]);
  });
});

it("hides for a report that says harm to a child until a person has answered, once for a post, and not for somebody whose last one was wrong", () => {
  expect(harmHides([])).toBe(false);
  for (const last of [null, "taken_down", "locked"] as const) expect(harmHides([{ last, again: false }]), String(last)).toBe(true);
  const wrong = { last: "left_up", again: false } as const, second = { last: null, again: true };
  expect(harmHides([wrong, wrong, second])).toBe(false);
  expect(harmHides([wrong, { last: null, again: false }])).toBe(true);
});

describe("the moves of a post", () => {
  it("are the ones that the database allows", () => {
    const list = /guard_forward_only\('CreatorPost',([\s\S]*?)'why sentAt/.exec(sql)![1]!;
    const moves = Object.values(MOVES).flatMap(from => Object.entries(from).flatMap(([one, to = []]) => to.map(next => `${one}>${next}`)));
    expect([...new Set(moves)].sort()).toEqual([...list.matchAll(/\w+>\w+/g)].map(([move]) => move).sort());
    expect([mayMove("clip", "shown", "taken_down"), mayMove("clip", "deleted", "locked"), mayMove("stream", "taken_down", "live"), mayMove("stream", "ended", "deleted")])
      .toEqual([true, false, false, false]);
  });

  it("lead a locked one back to what it was, and only one with no answer yet goes by the rest of its look", () => {
    const shownAt = new Date("2027-06-01T00:00:00Z"), clip = { kind: "clip", why: null, shownAt: null, gone: false } as const, stream = { ...clip, kind: "stream", shownAt } as const;
    for (const [one, rest, to] of [
      [{ ...clip, shownAt }, "sent_back", "shown"], [{ ...clip, shownAt, why: "copied" }, "shown", "taken_down"], [{ ...clip, why: "unsure" }, "shown", "sent_back"],
      [clip, "shown", "shown"], [clip, "sent_back", "sent_back"], [{ ...clip, shownAt, gone: true }, "shown", "deleted"],
      [stream, "shown", "ended"], [{ ...stream, why: "other" }, "shown", "taken_down"], [{ ...stream, gone: true }, "shown", "ended"],
    ] as const) {
      expect(afterLock(one, rest), JSON.stringify(one)).toBe(to);
      expect(mayMove(one.kind, "locked", to)).toBe(true);
    }
  });
});

it("keeps its words and numbers as the database takes them", () => {
  const { LOOK_WHY, PERSON_WHY, POST_REPORTS, CLOSED_AS, CLIP_FAILED, NOTICE_KINDS } = states;
  for (const word of [...LOOK_WHY, ...PERSON_WHY, ...POST_REPORTS, ...CLOSED_AS, ...CLIP_FAILED, ...NOTICE_KINDS]) expect(word).toMatch(/^[a-z][a-z_]{1,31}$/);
  expect(sql).toContain(`"bytes" BETWEEN 1 AND ${limits.CLIP_BYTES}`);
  expect(sql).toContain(`"durationMs" BETWEEN ${limits.CLIP_LEAST_MS} AND ${limits.CLIP_MOST_MS}`);
  expect(sql).toContain(`char_length("says") BETWEEN 1 AND ${limits.SAYS_MOST}`);
});
