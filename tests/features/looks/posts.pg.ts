import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, MAKERS, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { beginDeletion, finishDeletion } from "../../../src/features/accounts/repository.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { setAiLimit, wantLook } from "../../../src/features/record/record.ts";
import { answerReview, reviewRepository, saveReview } from "../../../src/features/reviews/reviews.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import {
  deletePost,
  editReply,
  editTalk,
  moderatePost,
  reply,
  startTalk,
  talkRepository,
} from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, createOffLooker, type Looker } from "../../../src/lib/server/looker.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// Every way to save words writes down a look, and a look that finds harm meets what people do to the post at that very moment
// (AI moderation spec, sections 2 and 5).
setDefaultTimeout(60_000);
const { id: gameId, slug } = GAMES[0],
  rae = "rae",
  minute = 60_000;
const made = createFakeLooker();
if (made.name === "off") throw new Error("The fake one looks");
const fake = made,
  adult = (userId: string) => ({ userId, ageBand: "adult" as const });
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  files: MemoryFileStore,
  people = 0;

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
const sweep = (looker: Looker = fake) =>
  inside(() =>
    sweepLooks({ looker, files, looks: { saidKey: new Uint8Array(32), postLockSince: null } }, clock, () =>
      Promise.resolve(),
    ),
  );
/** A talk with harm in it, that somebody with a page of their own wrote and somebody else reported. It waits for its look. */
async function harmful() {
  const by = "posts-writer-" + ++people,
    dates = { madeAt: now(), changedAt: now() };
  await db.user.create({
    data: {
      id: by,
      name: "Somebody",
      email: by + "@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
    },
  });
  await db.makerPage.create({ data: { userId: by, handle: by, name: "Somebody" } });
  const { id } = await db.talk.create({ data: { gameId, userId: by, title: "[child 90] Meet me", ...dates } });
  await db.talkReport.create({ data: { userId: MEMBERS[1].id, talkId: id, reason: "other", ...dates } });
  await db.$transaction(tx => wantLook(tx, fake, { kind: "talk", thingId: id, personId: by, at: now() }));
  return { by, id };
}
/** What became of a talk, and how many cases there are about it. Each case has its copy, and there is no other copy. */
async function ended(id: string) {
  const talk = await db.talk.findUnique({ where: { id } }),
    cases = await db.childSafetyCase.findMany({ where: { subjectId: id } });
  expect(files.keys()).toEqual(cases.map(({ lockedKey }) => lockedKey));
  return [talk ? (talk.hiddenAt ? "hidden" : "up") : "gone", cases.length];
}
/** Waits until this many wait for a row that something else holds. */
async function waiting(count: number) {
  for (const end = Date.now() + 5000; ;) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
    await Bun.sleep(10);
  }
}
/** Has two meet over one talk. Something else holds it until the first waits for it, and the second waits behind that. */
async function meet(id: string, first: () => Promise<unknown>, second: () => Promise<unknown>): Promise<unknown[]> {
  let both!: Promise<unknown[]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${id} FOR UPDATE`;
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

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await oldFiles(db);
  await db.user.create({
    data: {
      id: rae,
      name: "Rae",
      email: "rae@example.test",
      staffAssignments: { create: rolesOf("checker").map(role => ({ role })) },
    },
  });
  await atWork(db, rae, "checker");
  clock = new TestClock("2026-12-23T18:00:00Z");
  const on = { off: false, why: "A test", byId: "owner", at: now() };
  await db.staffSwitch.upsert({ where: { name: "ai_looks" }, create: { name: "ai_looks", ...on }, update: on });
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "owner", now: now() }));
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  files = new MemoryFileStore();
  await db.aiLook.deleteMany();
});

it("a look is written down for every new review, answer, talk and reply, and again for every change to its words", async () => {
  const player = adult(MEMBERS[0].id),
    maker = adult(MAKERS[0].id),
    reviews = reviewRepository(clock, fake),
    talks = talkRepository(clock, undefined, fake);
  await db.playerReview.delete({ where: { gameId_userId: { gameId, userId: player.userId } } });
  const save = async (work: () => Promise<unknown>) => {
    const answer = await inside(work);
    expect(answer).toHaveProperty("result");
    return (answer as { result: { id: string } }).result.id;
  };
  const review = (stars: number, words: string | null) =>
    save(() => saveReview(reviews, player, key(), slug, { stars, words, tellAFriend: null, showsPlayed: true }));
  const answer = (words: string) => save(() => answerReview(reviews, maker, key(), slug, reviewId, { words }));
  const looks = async () =>
    Object.fromEntries(
      (await db.aiLook.findMany()).map(({ kind, thingId, personId, state, round }) => [
        kind,
        [thingId, personId, state, round],
      ]),
    );

  const reviewId = await review(4, "I like the moon");
  await answer("So do we");
  const talkId = await save(() => startTalk(talks, maker, key(), slug, { title: "The next level", body: null }));
  const replyId = await save(() => reply(talks, maker, key(), talkId, { words: "It has two moons", under: null }));
  const all = (round: number) => ({
    review: [reviewId, player.userId, "waiting", round],
    answer: [reviewId, maker.userId, "waiting", round],
    talk: [talkId, maker.userId, "waiting", round],
    reply: [replyId, maker.userId, "waiting", round],
  });
  expect(await looks()).toEqual(all(1));

  await review(4, "I like the stars");
  await answer("Thank you");
  await save(() => editTalk(talks, maker, key(), talkId, { title: "The next two levels", body: null }));
  await save(() => editReply(talks, maker, key(), replyId, "It has three moons"));
  expect(await looks()).toEqual(all(2));

  // Taking the words out is a change to them, and stars alone are not.
  await review(4, null);
  expect((await looks()).review).toEqual(all(3).review);
  await review(5, null);
  expect((await looks()).review).toEqual(all(3).review);
});

it("what staff leave up after nothing checked an edit says nothing of the words our AI saw", async () => {
  const bad = "[scam 97] Win free coins today",
    maker = adult(MAKERS[0].id),
    talks = talkRepository(clock, undefined, fake),
    unchecked = talkRepository(clock, undefined, createOffLooker());
  const {
    result: { id },
  } = (await inside(() => startTalk(talks, maker, key(), slug, { title: bad, body: null }))) as {
    result: { id: string };
  };
  const cards = async () =>
    (await db.aiFlag.findMany({ where: { thingId: id }, orderBy: { at: "asc" } })).map(({ decision, decidedById }) => [
      decision,
      decidedById,
    ]);
  await sweep();
  clock.advance(minute);
  expect(
    await inside(() => editTalk(unchecked, maker, key(), id, { title: "All good now", body: null })),
  ).toHaveProperty("result");
  // No look was asked for, so staff still have to say what they think.
  expect(await cards()).toEqual([[null, null]]);
  const { changedAt } = await db.talk.findUniqueOrThrow({ where: { id } });
  clock.advance(minute);
  expect(
    await inside(() =>
      moderatePost(
        talks,
        adult(rae),
        key(),
        { talkId: id },
        { action: "leave-up", version: changedAt.toISOString(), reason: null } as never,
        pressBy(rae),
      ),
    ),
  ).toEqual({ result: { hidden: false } });
  expect(await cards()).toEqual([["changed", null]]);
  // So the first words are looked at when they come back.
  clock.advance(minute);
  expect(await inside(() => editTalk(talks, maker, key(), id, { title: bad, body: null }))).toHaveProperty("result");
  await sweep();
  expect(await cards()).toEqual([
    ["changed", null],
    [null, null],
  ]);
});

type End = [talk: "up" | "hidden" | "gone", cases: number];
type Meeting = [
  what: string,
  press: (talk: { by: string; id: string }) => Promise<unknown>,
  first: [answer: unknown, looks: number, end: End],
  after: [answer: unknown, end: End],
];
const leaves = { purgeAfter: expect.any(Date) };
describe.each<Meeting>([
  [
    "an edit",
    ({ by, id }) =>
      inside(() =>
        editTalk(talkRepository(clock, undefined, fake), adult(by), key(), id, { title: "All good now", body: null }),
      ),
    // The Owner gets the old words, and the new ones stay up.
    [{ result: { changed: true } }, 2, ["up", 1]],
    [404, ["hidden", 1]],
  ],
  [
    "a deletion",
    ({ by, id }) => inside(() => deletePost(talkRepository(clock, undefined, fake), adult(by), key(), { talkId: id })),
    [{ result: { deleted: true } }, 1, ["gone", 1]],
    [{ result: { deleted: true } }, ["gone", 1]],
  ],
  [
    "a person who leaves it up",
    ({ id }) =>
      inside(() =>
        moderatePost(
          talkRepository(clock, undefined, fake),
          adult(rae),
          key(),
          { talkId: id },
          { action: "leave-up", version: now().toISOString(), reason: null } as never,
          pressBy(rae),
        ),
      ),
    // Only the Owner ends what could be harm to a child.
    [{ result: { hidden: false } }, 1, ["hidden", 1]],
    [404, ["hidden", 1]],
  ],
  // Someone on their way out can come back, and a post of theirs is no less harmful.
  [
    "its writer, who leaves",
    ({ by }) => beginDeletion(db, by, null, clock.epochMs(), new Date(clock.epochMs() + 14 * 24 * 60 * minute)),
    [leaves, 1, ["hidden", 1]],
    [leaves, ["hidden", 1]],
  ],
])("a look that finds harm meets %s", (_, press, first, after) => {
  /** The next run finishes what the first one had to leave. */
  const tidied = async (id: string) => {
    clock.advance(3 * minute);
    await sweep();
    return ended(id);
  };

  it("which came first", async () => {
    const talk = await harmful(),
      [answer, looks, end] = first;
    expect(await meet(talk.id, () => press(talk), sweep)).toEqual([answer, looks]);
    expect(await tidied(talk.id)).toEqual(end);
  });

  it("which came second", async () => {
    const talk = await harmful(),
      [answer, end] = after;
    expect(await meet(talk.id, sweep, () => press(talk))).toEqual([1, answer]);
    expect(await tidied(talk.id)).toEqual(end);
  });
});

it.each(["first", "second"] as const)(
  "a look that finds harm meets the purge of its writer's account, which comes %s, and the Owner has the words either way",
  async order => {
    const { by, id } = await harmful(),
      reads = Promise.withResolvers<void>(),
      goesOn = Promise.withResolvers<void>();
    // The post was read while its writer was still here. The rest of the look comes when they are leaving for good.
    const looking = sweep({
      ...fake,
      look: async look => {
        reads.resolve();
        await goesOn.promise;
        return fake.look(look);
      },
    });
    await reads.promise;
    await beginDeletion(db, by, null, clock.epochMs() - 1, now());
    const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: by } });
    const look = () => {
        goesOn.resolve();
        return looking;
      },
      purge = () => finishDeletion(db, request.id, by, now(), "test", [], leavers(false, clock, db).closeMoney);
    if (order === "first") {
      // The purge finds that the Owner has no case yet, and leaves all as it was for its next run.
      expect(await meet(id, purge, look)).toEqual(["waits", 1]);
      expect(await ended(id)).toEqual(["hidden", 1]);
      expect(await purge()).toBe(true);
    } else {
      // The post is hidden before its words are copied, so the purge can come in between. Then it waits for its next run too.
      const [looks, purged] = await meet(id, look, purge);
      expect([looks, await purge()]).toEqual([1, purged === "waits"]);
    }
    expect(await ended(id)).toEqual(["gone", 1]);
    expect(await db.childSafetyCase.findFirst({ where: { subjectId: id } })).toMatchObject({
      uploaderId: by,
      wasUp: true,
      facts: { name: "Somebody", handle: by },
    });
  },
);

it("takes the account, then its page, then the post, as the purge does", async () => {
  const { by, id } = await harmful(),
    isFree = (query: Promise<unknown>) =>
      query.then(
        () => true,
        () => false,
      );
  let looking!: Promise<number>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${by} FOR UPDATE`;
      looking = sweep();
      await waiting(1);
      expect(await isFree(db.$queryRaw`SELECT id FROM "User" WHERE id = ${by} FOR UPDATE NOWAIT`)).toBe(false);
      expect(await isFree(db.$queryRaw`SELECT id FROM "Talk" WHERE id = ${id} FOR UPDATE NOWAIT`)).toBe(true);
    },
    { timeout: 20_000 },
  );
  expect([await looking, await ended(id)]).toEqual([1, ["hidden", 1]]);
});
