import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { CLIP_BYTES } from "../../../src/features/creators/limits.ts";
import type { PostState, SeenPost } from "../../../src/features/creators/ports.ts";
import {
  clearUnsent,
  countPost,
  deletePost,
  fanClipsToEncode,
  sendClip,
  startClip,
  takePosts,
  type NoClip,
} from "../../../src/features/creators/posts.ts";
import { recordEncoding, toMake } from "../../../src/features/creators/store/encoding.ts";
import { clipLook, deleteLadderOf, failedMarkOf, factsKeyOf } from "../../../src/features/games/ladders.ts";
import { countsOf, type LockPost } from "../../../src/features/creators/store/posts.ts";
import { restLooks, setAiLimit, startAgain } from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { Prisma } from "../../../src/lib/server/generated/prisma/client.ts";
import { createFakeLooker, createOffLooker } from "../../../src/lib/server/looker.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Posting a fan clip: who may, the limits, sending, a new clip in the place of one sent back, and deleting (sections 3.1 to 3.9 of the Slice
// 10a spec). No post can be deleted from the database, so each test has people and a day of its own.
setDefaultTimeout(60_000);
const { id: gameId, slug, makerUserId: maker } = GAMES[0],
  file = { bytes: 1000, type: "video/mp4" };
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  files: MemoryFileStore,
  root: AppRoot,
  people = 0,
  later: Promise<unknown>[] = [];

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
const now = () => new Date(clock.epochMs());
const hours = (count: number) => clock.advance({ hours: count });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  clock = new TestClock("2027-01-02T18:00:00Z");
  await seed(db as unknown as PrismaClient);
  await db.staffSwitch.upsert({
    where: { name: "ai_looks" },
    create: { name: "ai_looks", off: false, why: "", byId: "owner", at: now() },
    update: { off: false },
  });
  // The money is a month's, and these days can run into the next one.
  for (const at of [now(), new Date("2027-02-15T18:00:00Z")])
    await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "owner", now: at }));
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(() => {
  // Noon in Chicago, a day later.
  clock.set(
    clock.now().toZonedDateTimeISO("America/Chicago").add({ days: 1 }).with({ hour: 12, minute: 0 }).toInstant(),
  );
  files = new MemoryFileStore();
  later = [];
  root = {
    auth: { production: false },
    looker: createFakeLooker(),
    files,
    runInBackground: (task: () => Promise<unknown>) => {
      later.push(task());
    },
  } as unknown as AppRoot;
});

async function person(
  ageBand: Viewer["ageBand"] = "adult",
  adultOn: Date | null = new Date({ adult: "2000-01-01", under18: "2028-06-01", under16: "2030-06-01" }[ageBand]),
): Promise<Viewer> {
  const userId = `creator-${++people}`;
  await db.user.create({ data: { id: userId, name: "Somebody", email: userId + "@example.test", adultOn } });
  return {
    userId,
    sessionId: "s",
    name: "Somebody",
    handle: null,
    ageBand,
    ageVerified: false,
    isMember: false,
    isStaff: false,
  };
}
const start = (who: Viewer, change: Partial<{ game: string; bytes: number; type: string }> = {}, on = root) =>
  inside(() => startClip(on, who, { game: slug, ...file, ...change }, clock));
const send = (who: Viewer, id: string, says: string | null = null, on = root) =>
  inside(() => sendClip(on, who, id, { says, send: true }, clock));
const keep = (who: Viewer, id: string, says: string | null) =>
  inside(() => sendClip(root, who, id, { says, send: false }, clock));
/** Stands for what `childsafety` does to it (unit A7). */
const lock: LockPost = async (tx, id, at) => {
  await tx.creatorPost.update({ where: { id }, data: { state: "locked", lockedAt: at } });
};
/** Deletes a clip, and waits for its files as well, which nobody else does. */
async function drop(who: Viewer, id: string, by = lock, store: MemoryFileStore = files) {
  const gone = await inside(() => deletePost({ ...root, files: store }, who.userId, id, by, clock));
  await Promise.all(later);
  return gone;
}
/** A draft with an upload that began, so the next one is another draft. */
async function draft(who: Viewer): Promise<string> {
  const made = await start(who);
  if ("problem" in made) throw new Error("No draft: " + made.problem);
  await db.fanClip.update({ where: { postId: made.id }, data: { uploads: 1 } });
  return made.id;
}
/** What an upload that is whole leaves (unit A3): the one that began, or another. */
async function came(id: string) {
  const { uploads, round: before } = await clipOf(id),
    round = uploads > before ? uploads : uploads + 1;
  await db.fanClip.update({
    where: { postId: id },
    data: {
      uploads: round,
      round,
      cameAt: now(),
      tries: 0,
      sizes: [],
      failed: null,
      width: null,
      height: null,
      durationMs: null,
      encodedAt: null,
    },
  });
  await files.put(`fan/${id}/${round}/original.mp4`, new Uint8Array(1));
}
const moved: Partial<Record<PostState, () => object>> = {
  shown: () => ({ shownAt: now() }),
  sent_back: () => ({ why: "music" }),
  locked: () => ({ lockedAt: now() }),
  taken_down: () => ({ why: "music", downAt: now(), downById: "staff" }),
};
/** What the encoder, a look and staff do to it (units A4, A6, A7 and A9). */
async function to(id: string, ...states: PostState[]) {
  for (const state of states) await db.creatorPost.update({ where: { id }, data: { state, ...moved[state]?.() } });
}
async function sent(who: Viewer, ...states: PostState[]): Promise<string> {
  const id = await draft(who);
  await came(id);
  expect(await send(who, id)).toBe("sent");
  await to(id, ...states);
  return id;
}
const stateOf = async (id: string) => (await db.creatorPost.findUniqueOrThrow({ where: { id } })).state;
const clipOf = (id: string) => db.fanClip.findUniqueOrThrow({ where: { postId: id } });
/** Waits until this many wait for what something else holds. */
async function waiting(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(10)) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
  }
}
/** Has two meet over one post: something else holds it until the first waits for it, and the second waits behind that. */
async function meet<A, B>(id: string, first: () => Promise<A>, second: () => Promise<B>): Promise<[A, B]> {
  let both!: Promise<[A, B]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT "id" FROM "CreatorPost" WHERE "id" = ${id} FOR UPDATE`;
      const one = first();
      void one.catch(() => {});
      await waiting(1);
      both = Promise.all([one, second()]);
      void both.catch(() => {});
      await waiting(2);
    },
    { timeout: 20_000 },
  );
  return both;
}
/** Drafts with a file, all of one person's, as many as are asked for. */
async function fill(who: Viewer, count: number) {
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  await db.creatorPost.createMany({
    data: ids.map(id => ({
      id,
      kind: "clip" as const,
      state: "draft" as const,
      creatorUserId: who.userId,
      gameId,
      createdAt: now(),
    })),
  });
  await db.fanClip.createMany({ data: ids.map(postId => ({ postId, ...file, uploads: 1, round: 1, cameAt: now() })) });
}

const recover = () => inside(() => fanClipsToEncode(files, clock));

it("sends the exact key once and records a final failure only once, including the notice the limit reads", async () => {
  const who = await person(),
    id = await draft(who),
    key = `fan/${id}/1/original.mp4`,
    keys: string[] = [];
  const production = {
    ...root,
    auth: { ...root.auth, production: true },
    encoder: {
      async line(name: string) {
        keys.push(name);
      },
      async stream() {
        throw new Error("Wrong line");
      },
    },
  };
  await came(id);
  expect(await keep(who, id, "Hello")).toBe("kept");
  expect(keys).toEqual([]);
  expect(await send(who, id, "Hello", production)).toBe("sent");
  expect(await send(who, id, "Hello", production)).toBe("changed");
  await Promise.all(later);
  expect(keys).toEqual([key]);
  expect(await recover()).toContain(key);
  const mark = (why?: string) =>
    files.put(failedMarkOf(key), new TextEncoder().encode(JSON.stringify({ tries: 3, at: clock.epochMs(), why })));
  await mark();
  expect(await recover()).toContain(key);
  expect(await stateOf(id)).toBe("making");
  await mark("ours");
  await Promise.all([recover(), recover()]);
  expect(await stateOf(id)).toBe("failed");
  expect(await files.head(key)).toBeNull();
  expect(await clipOf(id)).toMatchObject({ tries: 3, failed: "ours" });
  expect(
    await db.creatorNotice.findMany({ where: { postId: id }, select: { kind: true, why: true, gameId: true } }),
  ).toEqual([{ kind: "failed", why: "ours", gameId }]);
  expect((await countsOf(db, who.userId, now())).ours).toBe(true);
  expect(await recover()).not.toContain(key);
});

it("makes a preview sample, waits for its look, then restores a shown clip without a second look", async () => {
  const who = await person(),
    id = await draft(who),
    key = `fan/${id}/1/original.mp4`;
  await came(id);
  await files.put(key, readFileSync("src/stories/clips/tall.mp4"));
  expect(await send(who, id)).toBe("sent");
  await Promise.all(later);
  expect(await files.head(factsKeyOf(key))).not.toBeNull();
  expect(await recover()).not.toContain(key);
  expect(await stateOf(id)).toBe("waiting");
  expect(await clipOf(id)).toMatchObject({ sizes: [240, 360], tries: 1, durationMs: 15_000, encodedAt: now() });
  expect(await clipLook(files, key)).not.toBeNull();
  const looks = () =>
    db.aiLook.findMany({ where: { kind: "fan_clip", thingId: id + ".1" }, select: { personId: true, state: true } });
  expect(await looks()).toEqual([{ personId: who.userId, state: "waiting" }]);
  await to(id, "shown", "locked");
  await db.fanClip.update({ where: { postId: id }, data: { encodedAt: null } });
  await deleteLadderOf(files, key);
  expect(await recover()).not.toContain(key);
  await db.creatorPost.update({ where: { id }, data: { state: "shown", lockedAt: null } });
  for (const why of ["ours", "too_slow"]) {
    await files.put(
      failedMarkOf(key),
      new TextEncoder().encode(JSON.stringify({ tries: 3, at: clock.epochMs(), why })),
    );
    expect(await recover()).not.toContain(key);
    expect(await files.head(failedMarkOf(key))).toBeNull();
    expect((await clipOf(id)).failed).toBeNull();
    expect(await recover()).toContain(key);
  }
  await files.put(
    factsKeyOf(key),
    new TextEncoder().encode(
      JSON.stringify({ width: 360, height: 640, durationMs: 20_000, hasAudio: false, sizes: [240, 360] }),
    ),
  );
  expect(await recover()).not.toContain(key);
  expect([await stateOf(id), (await clipOf(id)).encodedAt, await files.head(key)]).toEqual(["shown", now(), null]);
  expect(await looks()).toHaveLength(1);
});

it("a result for a deleted or replaced clip changes nothing, even when the replacement is making", async () => {
  const who = await person(),
    id = await sent(who);
  const find = async () => (await inside(toMake)).find(row => row.postId === id);
  const first = (await find())!;
  await to(id, "failed");
  await came(id);
  expect(await find()).toBeUndefined();
  expect(await send(who, id)).toBe("sent");
  await inside(() => recordEncoding(first, 3, "ours", now()));
  expect([await stateOf(id), (await clipOf(id)).failed]).toEqual(["making", null]);
  const second = (await find())!;
  await drop(who, id);
  await inside(() => recordEncoding(second, 1, "too_slow", now()));
  expect([await stateOf(id), await db.creatorNotice.count({ where: { postId: id } })]).toEqual(["deleted", 0]);
});

it("lets each person post of what they may see, and says no more than one word", async () => {
  const adult = await person(),
    teen = await person("under18"),
    child = await person("under16"),
    unknown = await person("under16", null);
  const production = { ...root, auth: { production: true } } as AppRoot,
    night = { game: "test-night" },
    no = (problem: NoClip) => ({ problem });
  expect(await start(adult)).toEqual({ id: expect.any(String) });
  expect(await start(adult, night)).toEqual({ id: expect.any(String) });
  // Under 18 while that is shut, and once it is open. Somebody whose age nobody knows answers that first, whatever is open.
  for (const young of [teen, child]) {
    expect(await start(young, {}, production)).toEqual(no("age"));
    expect(await start(young)).toEqual({ id: expect.any(String) });
    expect(await start(young, night)).toEqual(no("game"));
  }
  expect(await start(unknown)).toEqual(no("age"));
  // A maker may post of their own game.
  expect(await start({ ...adult, userId: maker })).toEqual({ id: expect.any(String) });

  for (const game of ["test-draft", "no-such-game"]) expect(await start(adult, { game })).toEqual(no("game"));
  // One that comes out later.
  const { releasedAt } = await db.game.findUniqueOrThrow({ where: { slug } });
  await db.game.update({ where: { slug }, data: { releasedAt: new Date(clock.epochMs() + 1000) } });
  expect(await start(adult)).toEqual(no("game"));
  await db.game.update({ where: { slug }, data: { releasedAt } });
  const held = await person(),
    leaving = await person(),
    blocks = await person(),
    blocked = await person();
  await db.accountHold.create({
    data: { userId: held.userId, kind: "for_good", reason: "scam", fromAt: now(), madeById: "staff" },
  });
  await db.user.update({ where: { id: leaving.userId }, data: { status: "pending_deletion" } });
  await db.personLimit.createMany({
    data: [
      { userId: blocks.userId, otherId: maker, kind: "block", madeAt: now() },
      { userId: maker, otherId: blocked.userId, kind: "block", madeAt: now() },
    ],
  });
  for (const who of [held, leaving, blocks, blocked]) expect(await start(who)).toEqual(no("game"));

  for (const bytes of [0, 1.5, CLIP_BYTES + 1]) expect(await start(adult, { bytes })).toEqual(no("size"));
  expect(await start(adult, { type: "image/png" })).toEqual(no("type"));
  expect(await start(adult, { bytes: CLIP_BYTES })).toEqual({ id: expect.any(String) });
});

it("has a maker's switch that only that maker presses, and asks it again when a clip is sent", async () => {
  const who = await person(),
    id = await draft(who),
    turn = (by: string, on: boolean) => inside(() => takePosts(by, gameId, on, clock));
  await came(id);
  expect(await turn(who.userId, false)).toBe(false);
  expect(await db.fanClipsOff.findMany({ select: { gameId: true } })).toEqual([{ gameId: "seed-money-comet" }]);
  for (let i = 0; i < 2; i++) expect(await turn(maker, false)).toBe(true);
  expect(await start(who)).toEqual({ problem: "off" });
  expect(await send(who, id, "My best run")).toEqual({ problem: "off" });
  expect([await stateOf(id), (await clipOf(id)).says]).toEqual(["draft", "My best run"]);
  for (let i = 0; i < 2; i++) expect(await turn(maker, true)).toBe(true);
  expect(await send(who, id, "My best run")).toBe("sent");
  // Nobody is told of it.
  expect(await db.creatorNotice.count({ where: { userId: { in: [who.userId, maker] } } })).toBe(0);
});

it("takes no clip while nobody could look at it, and keeps the words", async () => {
  const who = await person(),
    id = await draft(who),
    taken = { problem: "break" } as const;
  await came(id);
  const stopped = async (on = root) => {
    expect(await start(who, {}, on)).toEqual(taken);
    expect(await send(who, id, "Wait for it", on)).toEqual(taken);
    expect([await stateOf(id), (await clipOf(id)).says]).toEqual(["draft", "Wait for it"]);
    expect(await keep(who, id, null)).toBe("kept");
  };
  await stopped({ ...root, looker: createOffLooker() });
  for (const [name, on] of [
    ["ai_looks", false],
    ["fan_clips", undefined],
  ] as const) {
    await db.staffSwitch.upsert({
      where: { name },
      create: { name, off: true, why: "", byId: "owner", at: now() },
      update: { off: true },
    });
    await stopped();
    if (on === undefined) await db.staffSwitch.delete({ where: { name } });
    else await db.staffSwitch.update({ where: { name }, data: { off: on } });
  }
  await db.$transaction(tx => restLooks(tx, "money", now()));
  await stopped();
  await db.$transaction(tx => startAgain(tx, "rest_money"));
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 0, changedById: "owner", now: now() }));
  await stopped();
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "owner", now: now() }));
  expect(await send(who, id, "Wait for it")).toBe("sent");
});

it("counts three an hour and five a day, deleted ones too, and two tabs can't both be the fifth", async () => {
  const who = await person(),
    ids = [await draft(who), await draft(who), await draft(who)];
  expect(await start(who)).toEqual({ problem: "hour" });
  for (const id of ids) expect(await drop(who, id)).toBe(true);
  expect(await start(who)).toEqual({ problem: "hour" });
  hours(1);
  await draft(who);
  const both = await Promise.all([start(who), start(who, { game: GAMES[1].slug })]);
  expect(both.filter(one => "id" in one)).toHaveLength(1);
  expect(both.filter(one => "problem" in one)).toEqual([{ problem: "day" }]);
  // Midnight in Chicago ends the day and not the hour.
  clock.set(
    clock.now().toZonedDateTimeISO("America/Chicago").add({ days: 1 }).with({ hour: 23, minute: 50 }).toInstant(),
  );
  for (let i = 0; i < 3; i++) await draft(who);
  clock.advance({ minutes: 20 });
  expect(await start(who)).toEqual({ problem: "hour" });
  clock.advance({ minutes: 40 });
  await draft(who);
});

it("gives somebody their empty draft of a game again, for an hour", async () => {
  const who = await person(),
    first = await start(who),
    other = await start(who, { game: GAMES[1].slug });
  // Two more presses, one of them in another tab, and nothing of the day is used up.
  expect(await Promise.all([start(who), start(who)])).toEqual([first, first]);
  expect(await start(who, { game: GAMES[1].slug })).toEqual(other);
  expect(await db.creatorPost.count({ where: { creatorUserId: who.userId } })).toBe(2);
  expect(await start(await person())).not.toEqual(first);
  // Another file is another clip, and the first draft is still there for its own.
  const large = await start(who, { bytes: 2000 });
  expect(large).toEqual({ id: expect.any(String) });
  expect([first, other]).not.toContainEqual(large);
  expect(await Promise.all([start(who), start(who, { bytes: 2000 })])).toEqual([first, large]);
  expect(await start(who, { type: "video/webm" })).toEqual({ problem: "hour" });
  // One with an upload that began is no empty one, and neither is one that lost its place.
  const another = await person(),
    began = await draft(another),
    next = await start(another);
  expect(next).toEqual({ id: expect.any(String) });
  expect(next).not.toEqual({ id: began });
  hours(1);
  expect([{ id: began }, next]).not.toContainEqual(await start(another));
});

it("has at most two of a person's being made or looked at, whichever way they come", async () => {
  const who = await person(),
    third = await draft(who);
  await came(third);
  const first = await sent(who);
  await sent(who, "waiting");
  hours(1);
  expect(await start(who)).toEqual({ problem: "at_once" });
  expect(await send(who, third, "The third")).toEqual({ problem: "at_once" });
  expect([await stateOf(third), (await clipOf(third)).says]).toEqual(["draft", "The third"]);
  await to(first, "failed");
  const beside = await draft(who);
  await came(beside);
  const both = await Promise.all([send(who, third), send(who, beside)]);
  expect(both).toContain("sent");
  expect(both).toContainEqual({ problem: "at_once" });
});

it("keeps at most a hundred of one person's", async () => {
  const who = await person();
  await fill(who, 100);
  // Two days later, so none of today's limits is in the way.
  hours(48);
  expect(await start(who)).toEqual({ problem: "kept" });
  const one = await db.creatorPost.findFirstOrThrow({ where: { creatorUserId: who.userId }, select: { id: true } });
  await drop(who, one.id);
  const id = await draft(who);
  // One that they deleted while it was locked is gone for them, so it isn't counted either.
  expect(await start(who)).toEqual({ problem: "kept" });
  await came(id);
  await send(who, id);
  await to(id, "waiting", "locked");
  expect(await start(who)).toEqual({ problem: "kept" });
  await drop(who, id);
  await draft(who);
});

it("keeps half of Ruken's day for people who had a clip shown before", async () => {
  const known = await person(),
    other = await person(),
    third = await person(),
    crowd = await person(),
    late = await person(),
    another = await person();
  for (const who of [known, other, third]) await sent(who, "waiting", "shown");
  hours(24);
  await fill(crowd, 49);
  // The fiftieth place is held by an empty draft, for an hour.
  await draft(late);
  expect(await start(another)).toEqual({ problem: "busy" });
  expect(await start(known)).toEqual({ id: expect.any(String) });
  hours(1);
  await came(await draft(another));
  expect(await start(late)).toEqual({ problem: "busy" });
  // Both empty drafts are past their hour, so 50 are here, and then 99. Two people can't both have the hundredth, and that stops also who had one shown.
  await fill(known, 49);
  const both = await Promise.all([start(other), start(third)]);
  expect(both.filter(one => "id" in one)).toHaveLength(1);
  expect(both).toContainEqual({ problem: "busy" });
  // The next day everybody can again.
  hours(24);
  expect(await start(late)).toEqual({ id: expect.any(String) });
});

it("takes the first that was our fault off the five, and no other", async () => {
  const who = await person(),
    fault = () => db.creatorNotice.create({ data: { userId: who.userId, kind: "failed", why: "ours", at: now() } });
  for (let i = 0; i < 3; i++) await draft(who);
  hours(1);
  for (let i = 0; i < 2; i++) await draft(who);
  hours(1);
  expect(await start(who)).toEqual({ problem: "day" });
  await db.creatorNotice.create({ data: { userId: who.userId, kind: "failed", why: "too_long", at: now() } });
  expect(await start(who)).toEqual({ problem: "day" });
  await fault();
  await draft(who);
  await fault();
  expect(await start(who)).toEqual({ problem: "day" });
});

it("sends a clip once its file is here, once, and only its creator's", async () => {
  const who = await person(),
    id = await draft(who);
  expect(await keep(who, id, "First words")).toBe("kept");
  expect(await send(who, id, "Better words")).toBe("changed");
  expect((await clipOf(id)).says).toBe("Better words");
  await came(id);
  for (const other of [await person(), { ...who, userId: maker }])
    expect(await send(other, id, "Mine now")).toBe("missing");
  expect(await send(who, "no-such-post")).toBe("missing");
  const both = await Promise.all([send(who, id, "Better words"), send(who, id, "Better words")]);
  expect(both.sort()).toEqual(["changed", "sent"]);
  const post = await db.creatorPost.findUniqueOrThrow({ where: { id } });
  expect([post.state, post.sentAt, await db.fanClipSent.findMany({ where: { postId: id } })]).toEqual([
    "making",
    now(),
    [{ postId: id, round: 1, at: now() }],
  ]);
  // What is looked at is what people will read, so its words stand still from then on.
  for (const state of [null, "waiting", "shown", "taken_down", "locked"] as const) {
    if (state) await to(id, state);
    expect(await keep(who, id, "Other words"), String(state)).toBe("changed");
    expect(await send(who, id, "Other words"), String(state)).toBe("changed");
  }
  expect((await clipOf(id)).says).toBe("Better words");
});

it("sends a new clip in the place of one that was sent back or failed, with its words, as one of the five", async () => {
  const who = await person(),
    id = await draft(who);
  await keep(who, id, "Same words");
  await came(id);
  await send(who, id, "Same words");
  await to(id, "waiting", "sent_back");
  // Nothing new is here yet: one upload stopped half way, and the next is under way.
  await db.fanClip.update({ where: { postId: id }, data: { uploads: { increment: 2 } } });
  expect(await send(who, id, "Other words")).toBe("changed");
  expect([await stateOf(id), (await clipOf(id)).says]).toEqual(["sent_back", "Same words"]);
  await came(id);
  // In the same moment by the clock, and it still counts as later.
  expect(await send(who, id, "Same words")).toBe("sent");
  const { state, why, sentAt } = await db.creatorPost.findUniqueOrThrow({ where: { id } });
  expect([state, why, sentAt! > now(), (await clipOf(id)).says]).toEqual(["making", null, true, "Same words"]);
  await to(id, "failed");
  await came(id);
  // From two tabs at once.
  expect((await Promise.all([send(who, id, null), send(who, id, null)])).sort()).toEqual(["changed", "sent"]);
  expect(
    (await db.fanClipSent.findMany({ where: { postId: id }, orderBy: { round: "asc" } })).map(({ round }) => round),
  ).toEqual([1, 3, 4]);
  // One post, and three of the three an hour. A fourth clip in it waits as a new post would.
  await to(id, "failed");
  await came(id);
  expect(await send(who, id, "Fourth")).toEqual({ problem: "hour" });
  expect(await start(who)).toEqual({ problem: "hour" });
  expect([await stateOf(id), (await clipOf(id)).says]).toEqual(["failed", "Fourth"]);
  hours(2);
  expect(await send(who, id, "Fourth")).toBe("sent");
  await draft(who);
  expect(await start(who)).toEqual({ problem: "day" });
});

it("deletes a clip at once in every state, its words and its files, and leaves what our AI looked at to the sweep", async () => {
  const states: (PostState[] | null)[] = [
    null,
    [],
    ["waiting"],
    ["failed"],
    ["waiting", "sent_back"],
    ["waiting", "shown"],
    ["waiting", "shown", "taken_down"],
  ];
  for (const steps of states) {
    const path = steps ?? ["draft"];
    const who = await person(),
      id = await draft(who),
      reporter = await person(),
      still = `fan/${id}/1/look/000.jpg`;
    await came(id);
    await (steps ? send : keep)(who, id, "Gone soon");
    await to(id, ...(steps ?? []));
    for (const key of [`fan/${id}/1/480.mp4`, still, "fan/other/1/original.mp4"])
      await files.put(key, new Uint8Array(1));
    await db.creatorReport.create({
      data: { userId: reporter.userId, postId: id, reason: "scam", madeAt: now(), changedAt: now() },
    });
    expect(await drop(reporter, id), path.join()).toBe(false);
    expect(await drop(who, id), path.join()).toBe(true);
    expect([await stateOf(id), (await clipOf(id)).says], path.join()).toEqual(["deleted", null]);
    expect(
      files.keys().filter(key => key.includes(id)),
      path.join(),
    ).toEqual(steps ? [still] : []);
    expect(files.keys()).toContain("fan/other/1/original.mp4");
    expect(await db.creatorReport.findFirst({ where: { postId: id } })).toMatchObject({
      closedAs: "gone",
      closedAt: now(),
    });
    expect(await drop(who, id)).toBe(false);
  }
});

it("keeps what our AI looked at of an older clip, whose harm may still wait for its lock", async () => {
  const who = await person(),
    id = await sent(who, "failed"),
    still = `fan/${id}/1/look/000.jpg`;
  await files.put(still, new Uint8Array(1));
  await came(id);
  await files.delete(`fan/${id}/1/original.mp4`);
  expect(await send(who, id)).toBe("sent");
  expect(await drop(who, id)).toBe(true);
  expect(files.keys()).toEqual([still]);
});

it("leaves a locked one for its case, and locks one that may harm a child before it goes", async () => {
  const who = await person(),
    locked = await sent(who, "waiting", "locked");
  expect(await drop(who, locked)).toBe(true);
  expect([
    await stateOf(locked),
    await db.lockedPostDeleted.count({ where: { postId: locked } }),
    files.keys(),
  ]).toEqual(["locked", 1, [`fan/${locked}/1/original.mp4`]]);
  // From then on there is no such clip for them.
  expect(await drop(who, locked)).toBe(false);
  expect(await send(who, locked)).toBe("missing");

  const reported = await sent(who, "waiting", "shown"),
    before = files.keys();
  const { id } = await db.creatorReport.create({
    data: { userId: (await person()).userId, postId: reported, reason: "child", madeAt: now(), changedAt: now() },
  });
  // A lock that fails, or doesn't lock it, leaves it as it was.
  for (const broken of [() => Promise.reject(new Error("No lock")), () => Promise.resolve()])
    await expect(drop(who, reported, broken)).rejects.toThrow();
  expect([
    await stateOf(reported),
    await db.lockedPostDeleted.count({ where: { postId: reported } }),
    files.keys(),
  ]).toEqual(["shown", 0, before]);
  expect(await drop(who, reported)).toBe(true);
  expect([
    await stateOf(reported),
    await db.lockedPostDeleted.count({ where: { postId: reported } }),
    files.keys(),
  ]).toEqual(["locked", 1, before]);
  // The report waits for the Owner, and for its creator there is no such clip.
  expect(await db.creatorReport.findUnique({ where: { id } })).toMatchObject({ closedAt: null });
  expect(await drop(who, reported)).toBe(false);

  // One that has its answer is no reason to lock.
  const answered = await sent(who, "waiting", "shown"),
    reporter = await person();
  await db.creatorReport.create({
    data: {
      userId: reporter.userId,
      postId: answered,
      reason: "child",
      madeAt: now(),
      changedAt: now(),
      closedAt: now(),
      closedAs: "left_up",
    },
  });
  expect(await drop(who, answered)).toBe(true);
  expect(await stateOf(answered)).toBe("deleted");
});

it("is deleted for everybody when its files can't go yet, and comes after what holds the post", async () => {
  const who = await person(),
    id = await sent(who, "waiting", "shown"),
    broken = Object.assign(new MemoryFileStore(), { list: () => Promise.reject(new Error("The store is down")) });
  const said = spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(await drop(who, id, lock, broken)).toBe(true);
    expect(said.mock.calls).toEqual([[`Files of a deleted clip stayed: ${id}, Error`]]);
  } finally {
    said.mockRestore();
  }
  expect(await stateOf(id)).toBe("deleted");
  // The answer waits for no file, so how long it takes says nothing of a lock.
  const slow = await sent(who),
    silent = Object.assign(new MemoryFileStore(), { list: () => new Promise<never>(() => {}) });
  expect(await inside(() => deletePost({ ...root, files: silent }, who.userId, slow, lock, clock))).toBe(true);
  later = [];

  // The encoder is done in the same moment. The deletion waits for it, and sees that a look can have begun.
  const other = await sent(who),
    look = `fan/${other}/1/look/000.jpg`;
  let gone: Promise<boolean> | undefined;
  await db.$transaction(
    async tx => {
      await tx.creatorPost.update({ where: { id: other }, data: { state: "waiting" } });
      await files.put(look, new Uint8Array(1));
      gone = drop(who, other);
      void gone.catch(() => {});
      await waiting(1);
    },
    { timeout: 20_000 },
  );
  expect(await gone).toBe(true);
  expect([await stateOf(other), files.keys().filter(key => key.includes(other))]).toEqual(["deleted", [look]]);
});

it("lets go of what nobody sent for a day, and of nothing else", async () => {
  const who = await person(),
    old = await draft(who),
    back = await sent(who, "waiting", "sent_back"),
    shown = await sent(who, "waiting", "shown");
  await came(old);
  await keep(who, old, "Never sent");
  hours(1);
  const young = await draft(who);
  await came(young);
  // A new clip in the place of the one that was sent back.
  await came(back);
  const clear = () => inside(() => clearUnsent(files, clock)),
    left = () => files.keys().sort(),
    all = left();
  hours(22);
  await clear();
  expect(left()).toEqual(all);
  clock.advance({ hours: 1, minutes: 1 });
  await clear();
  expect([await stateOf(old), (await clipOf(old)).says]).toEqual(["deleted", null]);
  expect(left()).toEqual(all.filter(key => !key.includes(old)));
  hours(1);
  await clear();
  expect(await stateOf(young)).toBe("deleted");
  // That one keeps its state and what came before, and they pick again.
  expect([await stateOf(back), (await clipOf(back)).cameAt, (await clipOf(back)).round]).toEqual([
    "sent_back",
    null,
    2,
  ]);
  expect(left()).toEqual([`fan/${back}/1/original.mp4`, `fan/${shown}/1/original.mp4`].sort());
  expect(await send(who, back)).toBe("changed");
  await came(back);
  expect(await send(who, back)).toBe("sent");
});

it("lets a Post and the clean-up of the same clip come one after the other, whichever is first", async () => {
  const clear = () => inside(() => clearUnsent(files, clock));
  // What other tests left goes first, so the clean-up has these two alone.
  await clear();
  for (const first of ["Post", "clean-up"]) {
    const who = await person(),
      id = await sent(who, "failed"),
      file = `fan/${id}/2/original.mp4`,
      post = () => send(who, id);
    await came(id);
    hours(25);
    const said = first === "Post" ? (await meet(id, post, clear))[0] : (await meet(id, clear, post))[1];
    expect([said, await stateOf(id), files.keys().includes(file)], first).toEqual(
      first === "Post" ? ["sent", "making", true] : ["changed", "failed", false],
    );
  }
});

it("goes on with the others when the database fails for one, and takes that one the next time", async () => {
  await inside(() => clearUnsent(files, clock));
  const who = await person(),
    ids = [await draft(who), await draft(who)].sort(),
    said = spyOn(console, "error").mockImplementation(() => {});
  let asked = 0;
  const failing = new Proxy(db, {
    get(_, name) {
      const value: unknown = Reflect.get(db, name);
      if (name === "$transaction" && ++asked === 1) return () => Promise.reject(new Error("The database is down"));
      return typeof value === "function" ? value.bind(db) : value;
    },
  });
  hours(25);
  try {
    await databasePerRequest(
      () => failing,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await clearUnsent(files, clock);
        return new Response();
      },
    });
    expect(said.mock.calls).toEqual([[`A clip that nobody sent stayed: ${ids[0]}, Error`]]);
  } finally {
    said.mockRestore();
  }
  expect(await Promise.all(ids.map(stateOf))).toEqual(["draft", "deleted"]);
  await inside(() => clearUnsent(files, clock));
  expect(await stateOf(ids[0]!)).toBe("deleted");
});

it("goes on with the others when the files of one can't go", async () => {
  await inside(() => clearUnsent(files, clock));
  const who = await person(),
    ids = [await draft(who), await draft(who)].sort(),
    all = new MemoryFileStore(),
    folders: string[] = [],
    said = spyOn(console, "error").mockImplementation(() => {});
  const once = Object.assign(all, {
    deleteAll: (folder: string) =>
      folders.push(folder) === 1 ? Promise.reject(new Error("The store is down")) : Promise.resolve(1),
  });
  hours(25);
  try {
    await inside(() => clearUnsent(once, clock));
    expect(said.mock.calls).toEqual([[`Files of a deleted clip stayed: ${ids[0]}, Error`]]);
  } finally {
    said.mockRestore();
  }
  expect(folders.sort()).toEqual(ids.map(id => `fan/${id}/`));
  for (const id of ids) expect(await stateOf(id)).toBe("deleted");
});

it("counts what happened with a post by the day in Chicago, and not its creator's own", async () => {
  const id = await sent(await person(), "waiting", "shown"),
    seen = (as: SeenPost["as"]) => ({ post: id, as }) as unknown as SeenPost;
  const count = (what: "watched" | "played", as: SeenPost["as"] = "anyone") =>
    inside(() => countPost(seen(as), what, clock));
  await Promise.all([count("watched"), count("watched"), count("played")]);
  for (const as of ["creator", "staff"] as const) await count("watched", as);
  // It is the next day in London by then, and not yet in Chicago.
  hours(11);
  await count("watched");
  hours(1);
  await count("played");
  const days = await db.postDay.findMany({
    where: { postId: id },
    orderBy: { day: "asc" },
    select: { watched: true, played: true },
  });
  expect(days).toEqual([
    { watched: 3, played: 1 },
    { watched: 0, played: 1 },
  ]);
});

it("reads no table of posts whole while everybody waits for the counts", async () => {
  // Many people with posts of long ago. They stay, so this test is the last.
  await db.$executeRaw`INSERT INTO "User" ("id", "name", "email", "updatedAt") SELECT 'many-' || n, 'Somebody', 'many-' || n || '@example.test', now() FROM generate_series(1, 2000) n`;
  await db.$executeRaw`INSERT INTO "CreatorPost" ("id", "kind", "state", "creatorUserId", "gameId", "createdAt")
    SELECT 'many-' || n, 'clip', 'draft', 'many-' || (n % 2000 + 1), ${gameId}, '2026-06-01T12:00:00Z' FROM generate_series(1, 40000) n`;
  await db.$executeRaw`UPDATE "CreatorPost" SET "state" = 'deleted' WHERE "id" LIKE 'many-%'`;
  await db.$executeRaw`VACUUM ANALYZE "CreatorPost"`;
  type Plan = { "Node Type": string; "Relation Name"?: string; Plans?: Plan[] };
  // The same question, asked how it would be answered.
  const asked = {
    $queryRaw: ([first, ...rest]: TemplateStringsArray, ...values: unknown[]) =>
      db.$queryRaw(Prisma.sql(["EXPLAIN (FORMAT JSON) " + first, ...rest], ...values)),
  };
  const answer = (await countsOf(asked as unknown as Prisma.TransactionClient, "many-1", now())) as unknown as {
    "QUERY PLAN": { Plan: Plan }[];
  };
  const nodes = (plan: Plan): Plan[] => [plan, ...(plan.Plans ?? []).flatMap(nodes)],
    all = nodes(answer["QUERY PLAN"][0]!.Plan).filter(node => node["Relation Name"] === "CreatorPost");
  expect(all.length).toBeGreaterThan(3);
  expect(all.filter(node => node["Node Type"] === "Seq Scan")).toEqual([]);
});
