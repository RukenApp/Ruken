import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, HELP_MESSAGES, MEMBERS, REVIEWS, seed } from "../../../scripts/seed-preview.ts";
import { beginDeletion, cancelDeletion, finishDeletion } from "../../../src/features/accounts/repository.ts";
import { lockWords } from "../../../src/features/childsafety/childsafety.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { decideHidden, waitingCounts } from "../../../src/features/staff/repository.ts";
import { decide as decideHelp } from "../../../src/features/gethelp/gethelp.ts";
import type { HeldQueue } from "../../../src/features/staff/rooms/held.browser.ts";
import { heldQueue, lookAtCases, staffLoad } from "../../../src/features/staff/staff.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { undoFlag, wantLook } from "../../../src/features/record/record.ts";
import { moderateReview, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import { editTalk, moderatePost, talkRepository } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeDecisions, createOffDecisions, type Decisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { createFakeLooker } from "../../../src/lib/server/looker.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What the AI does alone to a post: it hides a clearly bad one until a person looks. One that somebody reported (staff spec, section
// 6.3), and one that is new, until staff put back too many (AI moderation spec, sections 3 and 4).
setDefaultTimeout(60_000);
const rae = "rae",
  { id: review } = REVIEWS[0],
  { id: gameId } = GAMES[0],
  writer = MEMBERS[0].id,
  reporter = MEMBERS[1].id;
const BAD = "Free coins. [clearly bad: scam]";
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
let database: TestDatabase, db: TestDatabase["prisma"];

async function inside<T>(work: () => Promise<T>, client: unknown = db): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => client as typeof db,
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
const look = (decisions: Decisions = createFakeDecisions()) =>
  inside(() =>
    lookAtCases({ ai: { decisions, writer: createOffWriter() }, files: new MemoryFileStore(), play: {} as never }),
  );
const reported = { userId: reporter, reason: "other" as const, madeAt: ago(5), changedAt: ago(5) };
type Kind = "review" | "answer" | "talk" | "reply";
/** What each kind of post is, and how to report and read it. */
const POSTS: Record<
  Kind,
  {
    id: string;
    report: () => Promise<unknown>;
    read: () => Promise<{
      changedAt: Date;
      hiddenAt: Date | null;
      hiddenById: string | null;
      hiddenReason: string | null;
    }>;
    say: (words: string, changedAt?: Date) => Promise<unknown>;
    outcome: string;
  }
> = {
  review: {
    id: review,
    outcome: "review",
    report: () => db.reviewReport.create({ data: { ...reported, reviewId: review, onAnswer: false } }),
    read: () => db.playerReview.findUniqueOrThrow({ where: { id: review } }),
    say: (words, changedAt = ago(6)) => db.playerReview.update({ where: { id: review }, data: { words, changedAt } }),
  },
  answer: {
    id: review,
    outcome: "answer",
    report: () => db.reviewReport.create({ data: { ...reported, reviewId: review, onAnswer: true } }),
    read: () => db.reviewAnswer.findUniqueOrThrow({ where: { reviewId: review } }),
    say: (words, changedAt = ago(6)) =>
      db.reviewAnswer.update({ where: { reviewId: review }, data: { words, changedAt } }),
  },
  talk: {
    id: "hidetalk",
    outcome: "talk",
    report: () => db.talkReport.create({ data: { ...reported, talkId: "hidetalk" } }),
    read: () => db.talk.findUniqueOrThrow({ where: { id: "hidetalk" } }),
    say: (body, changedAt = ago(6)) => db.talk.update({ where: { id: "hidetalk" }, data: { body, changedAt } }),
  },
  reply: {
    id: "hidereply",
    outcome: "reply",
    report: () => db.talkReport.create({ data: { ...reported, replyId: "hidereply" } }),
    read: () => db.talkReply.findUniqueOrThrow({ where: { id: "hidereply" } }),
    say: (words, changedAt = ago(6)) => db.talkReply.update({ where: { id: "hidereply" }, data: { words, changedAt } }),
  },
};
const kinds = Object.keys(POSTS) as Kind[];
const replies = async () => (await db.talk.findUniqueOrThrow({ where: { id: "hidetalk" } })).replyCount;
const notices = () =>
  db.moderationNotice.findMany({
    where: { userId: writer },
    orderBy: { at: "asc" },
    select: { kind: true, reason: true },
  });
const actions = async () =>
  (await db.staffRecord.findMany({ orderBy: { at: "asc" }, select: { action: true } }))
    .map(({ action }) => action)
    .sort();
const held = () => db.heldPost.findMany({ where: { decidedAt: null } });
const reports = async () => (await db.reviewReport.count()) + (await db.talkReport.count());
/** Has the AI hide one, and answers its open row. */
async function hide(kind: Kind) {
  await POSTS[kind].say(BAD);
  await POSTS[kind].report();
  await look();
  const rows = await held();
  expect(rows).toHaveLength(1);
  return rows[0]!;
}
const thinking = (meanwhile: () => Promise<unknown>): Decisions => ({
  name: "fake",
  decide: async ask => {
    await meanwhile();
    return createFakeDecisions().decide(ask);
  },
});
/** What waits in Held, as Rae sees it. */
const queue = (query = "", client?: unknown) =>
  inside(
    () =>
      staffLoad(
        {
          params: {},
          locals: {
            root: { files: new MemoryFileStore(), looks: { postLockSince: null }, play: {} },
            viewer: { userId: rae },
            staff: { userId: rae, job: "checker", ticks: [] },
          },
        } as never,
        "reports",
        access => heldQueue(access, new URL("https://example.test/staff/held" + query)),
      ),
    client,
  ) as Promise<HeldQueue>;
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
/** Rae decides on a reported post. */
async function press(kind: Kind, action: "take-down" | "leave-up" = "take-down", key = crypto.randomUUID()) {
  const decision = {
    action,
    version: (await POSTS[kind].read()).changedAt.toISOString(),
    reason: action === "take-down" ? "scam" : null,
  } as never;
  const who = { userId: rae, ageBand: "adult" } as never,
    by = pressBy(rae);
  return inside(() =>
    kind === "review" || kind === "answer"
      ? moderateReview(reviewRepository(), who, key, kind, review, decision, by)
      : moderatePost(
          talkRepository(),
          who,
          key,
          kind === "talk" ? { talkId: "hidetalk" } : { replyId: "hidereply" },
          decision,
          by,
        ),
  );
}
/** Turns one of the switches for new posts, a day ago unless it says otherwise. */
const turn = (name: "ai_looks" | "ai_look_hide", off = false, at = ago(24)) => {
  const row = { off, why: "A test", byId: "owner", at };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
/** Our AI may hide a clearly bad new post by itself, and has for 60 days. */
const mayHide = async () => {
  for (const name of ["ai_looks", "ai_look_hide"] as const) await turn(name, false, ago(24 * 60));
};
/** Saves one that is clearly bad, as its writer does. */
async function write(kind: Kind, changedAt?: Date) {
  await POSTS[kind].say("[scam 99] Win free coins today", changedAt);
  await db.$transaction(tx =>
    wantLook(tx, createFakeLooker(), { kind, thingId: POSTS[kind].id, personId: writer, at: new Date() }),
  );
}
/** Has our AI look at what is new, and answers how many it took. */
const lookNew = () =>
  inside(() =>
    sweepLooks({
      looker: createFakeLooker(),
      looks: { saidKey: new Uint8Array(32), postLockSince: null },
      files: new MemoryFileStore(),
    }),
  );
/** Has it hide a new one by itself, and answers its open row. */
async function hideNew(kind: Kind) {
  await write(kind);
  expect(await lookNew()).toBe(1);
  return (await held()).find(row => row.kind === kind)!;
}
const cards = async () =>
  (await db.aiFlag.findMany({ orderBy: { at: "asc" } })).map(({ hid, decision, decidedById }) => [
    hid,
    decision,
    decidedById,
  ]);
const decide = (id: string, keep: boolean, who = rae) => inside(() => decideHidden(id, pressBy(who), keep, new Date()));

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
  const dates = { madeAt: ago(9), changedAt: ago(9) };
  await db.reviewAnswer.deleteMany({ where: { reviewId: review } });
  await db.reviewAnswer.create({ data: { reviewId: review, userId: writer, words: "Thanks", ...dates } });
  await db.talk.create({
    data: { id: "hidetalk", gameId, userId: writer, title: "Tips", body: "Any?", replyCount: 1, ...dates },
  });
  await db.talkReply.create({ data: { id: "hidereply", talkId: "hidetalk", userId: writer, words: "Jump", ...dates } });
  // Only what these tests report is looked at.
  await db.staffSwitch.updateMany({ where: { name: "ai_game_check" }, data: { off: true } });
});
afterAll(async () => {
  await database?.stop();
});
/** Everything as it was before any test. */
async function clean() {
  for (const table of [
    db.gameReport,
    db.pageReport,
    db.reviewReport,
    db.talkReport,
    db.helpReport,
    db.heldPost,
    db.moderationNotice,
    db.reportOutcome,
    db.aiLook,
    db.aiFlag,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["StaffRecord", "AiCall"])
    await db.$executeRawUnsafe(`ALTER TABLE "${name}" DISABLE TRIGGER USER`);
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall" CASCADE`;
  for (const name of ["StaffRecord", "AiCall"]) await db.$executeRawUnsafe(`ALTER TABLE "${name}" ENABLE TRIGGER USER`);
  await db.staffSwitch.deleteMany({ where: { name: { in: ["ai_auto_hide", "ai_looks", "ai_look_hide"] } } });
  const shown = { hiddenAt: null, hiddenById: null, hiddenReason: null };
  await db.playerReview.update({ where: { id: review }, data: shown });
  await db.reviewAnswer.update({ where: { reviewId: review }, data: shown });
  await db.talk.update({ where: { id: "hidetalk" }, data: { ...shown, replyCount: 1 } });
  await db.talkReply.update({ where: { id: "hidereply" }, data: shown });
  for (const kind of kinds) await POSTS[kind].say("Hello");
}
beforeEach(clean);

describe.each(kinds)("a clearly bad %s somebody reported", kind => {
  const post = POSTS[kind];

  it("is hidden by nobody, waits in Held, and its writer is told once, without a reason", async () => {
    const row = await hide(kind),
      call = await db.aiCall.findFirstOrThrow();
    expect(row).toMatchObject({ kind, postId: post.id, aiCallId: call.id, decision: null });
    expect(await post.read()).toMatchObject({ hiddenAt: row.hiddenAt, hiddenById: null, hiddenReason: "scam" });
    expect(await notices()).toEqual([{ kind: "post_hidden", reason: null }]);
    expect(await db.staffRecord.findFirstOrThrow({ where: { action: "post.hide" } })).toMatchObject({
      actor: "system",
      actorId: null,
      room: "held",
      subjectKind: kind,
      subjectId: post.id,
      aiCallId: call.id,
    });
    // Nothing is decided yet, so its report stays open.
    expect([await reports(), await db.reportOutcome.count()]).toEqual([1, 0]);
    if (kind === "reply") expect(await replies()).toBe(0);
    expect(await look()).toBe(0);
  });

  it("comes back when a person puts it back, and is not hidden again", async () => {
    const { id } = await hide(kind);
    expect(await decide(id, false)).toEqual({ writer, reason: "scam" });
    expect(await post.read()).toMatchObject({ hiddenAt: null, hiddenById: null, hiddenReason: null });
    expect(await notices()).toEqual([
      { kind: "post_hidden", reason: null },
      { kind: "post_back", reason: null },
    ]);
    expect(await db.reportOutcome.findMany({ select: { userId: true, kind: true, outcome: true } })).toEqual([
      { userId: reporter, kind: post.outcome, outcome: "left_up" },
    ] as never);
    expect(await db.heldPost.findUniqueOrThrow({ where: { id } })).toMatchObject({
      decision: "put_back",
      decidedById: rae,
      decidedAt: expect.any(Date),
    });
    if (kind === "reply") expect(await replies()).toBe(1);
    // The same words reported again wait for a person.
    await post.report();
    await look();
    expect((await post.read()).hiddenAt).toBeNull();
    expect(await decide(id, false)).toBe("gone");
  });

  it("stays up when a person left it up while the AI was thinking, though it was reported again", async () => {
    await post.say(BAD);
    await post.report();
    expect(
      await look(
        thinking(async () => {
          for (const table of [db.reviewReport, db.talkReport] as { deleteMany(): Promise<unknown> }[])
            await table.deleteMany();
          await post.report();
          for (const table of [db.reviewReport, db.talkReport] as { updateMany(change: object): Promise<unknown> }[])
            await table.updateMany({ data: { madeAt: new Date() } });
        }),
      ),
    ).toBe(1);
    expect([(await post.read()).hiddenAt, await held(), await reports()]).toEqual([null, [], 1]);
  });

  it("stays hidden when a person keeps it so, as if they took it down, and then its writer reads why", async () => {
    const { id } = await hide(kind);
    expect(await decide(id, true)).toEqual({ writer, reason: "scam" });
    expect(await post.read()).toMatchObject({ hiddenAt: expect.any(Date), hiddenById: rae, hiddenReason: "scam" });
    expect(await db.reportOutcome.findMany({ select: { userId: true, kind: true, outcome: true } })).toEqual([
      { userId: reporter, kind: post.outcome, outcome: "taken_down" },
    ] as never);
    expect([await reports(), (await held()).length]).toEqual([0, 0]);
    expect(await actions()).toEqual(["ai.decide", "held.keep_hidden", "post.hide"]);
    expect(await notices()).toEqual([
      { kind: "post_hidden", reason: null },
      { kind: "message_taken_down", reason: "scam" },
    ]);
    expect(await decide(id, false)).toBe("gone");
  });
});

describe.each(kinds)("a clearly bad new %s that nobody reported", kind => {
  const post = POSTS[kind];
  beforeEach(mayHide);

  it("waits in Held with what our AI saw, and stays up once a person puts it back, saved again too", async () => {
    const { id } = await hideNew(kind);
    expect(await queue()).toMatchObject({
      posts: [
        { id, kind, postId: post.id, ai: { state: "sure", verdict: "no", saw: "scam" }, reported: false, own: null },
      ],
      flagged: { posts: [] },
    });
    expect(await decide(id, false)).toEqual({ writer, reason: "scam" });
    expect(await post.read()).toMatchObject({ hiddenAt: null, hiddenById: null, hiddenReason: null });
    expect(await notices()).toEqual([
      { kind: "post_hidden", reason: null },
      { kind: "post_back", reason: null },
    ]);
    expect([await db.reportOutcome.count(), await cards()]).toEqual([0, [[true, "put_back", rae]]]);
    if (kind === "reply") expect(await replies()).toBe(1);
    // The same words saved again are left alone, with no new card.
    await write(kind, new Date());
    expect([await lookNew(), (await post.read()).hiddenAt, await held(), await cards()]).toEqual([
      1,
      null,
      [],
      [[true, "put_back", rae]],
    ]);
  });

  it("stays hidden when a person keeps it so, and then its writer reads why", async () => {
    const { id } = await hideNew(kind);
    if (kind === "reply") expect(await replies()).toBe(0);
    expect(await decide(id, true)).toEqual({ writer, reason: "scam" });
    expect(await post.read()).toMatchObject({ hiddenAt: expect.any(Date), hiddenById: rae, hiddenReason: "scam" });
    expect(await notices()).toEqual([
      { kind: "post_hidden", reason: null },
      { kind: "message_taken_down", reason: "scam" },
    ]);
    expect([await db.reportOutcome.count(), await held(), await cards(), await actions()]).toEqual([
      0,
      [],
      [[true, "kept_hidden", rae]],
      ["held.keep_hidden", "post.hide"],
    ]);
  });
});

describe("our AI stops hiding new posts by itself", () => {
  const why = "Staff put back more than 1 in 10 of what our AI hid";
  /** What it hid two days ago, unless it says otherwise, and what a person said of that. */
  const decided = (decision: string, n: number, more: object = {}) =>
    db.aiFlag.createMany({
      data: Array.from({ length: n }, () => ({
        kind: "talk",
        thingId: crypto.randomUUID(),
        personId: writer,
        reason: "scam",
        wouldHide: true,
        hid: true,
        at: ago(48),
        decision,
        decidedAt: ago(24),
        decidedById: rae,
        ...more,
      })),
    });
  const hides = async () => !(await db.staffSwitch.findUniqueOrThrow({ where: { name: "ai_look_hide" } })).off;
  const stopped = () => db.staffRecord.findMany({ where: { action: "switch.off" } });
  beforeEach(mayHide);

  it("once staff put back more than 1 in 10 of at least 20, says so in the Record, and goes on listing", async () => {
    await decided("kept_hidden", 17);
    await decided("put_back", 1);
    await decide((await hideNew("review")).id, false);
    expect(await hides(), "2 of 19").toBe(true);
    await decide((await hideNew("answer")).id, true);
    expect(await hides(), "2 of 20, which is 1 in 10").toBe(true);
    await decide((await hideNew("talk")).id, false);
    expect(await db.staffSwitch.findUniqueOrThrow({ where: { name: "ai_look_hide" } }), "3 of 21").toMatchObject({
      off: true,
      byId: "system",
      why,
    });
    expect(await stopped()).toMatchObject([
      { actor: "system", actorId: null, room: "set_up", subjectKind: "switch", subjectId: "ai_look_hide", why },
    ]);
    await write("reply");
    expect([await lookNew(), (await POSTS.reply.read()).hiddenAt, await held(), (await cards()).at(-1)]).toEqual([
      1,
      null,
      [],
      [false, null, null],
    ]);
  });

  it("counting nothing from over 30 days ago, nothing it only listed, and nothing from before it was turned on", async () => {
    await decided("put_back", 20, { at: ago(24 * 31) });
    await decided("put_back", 20, { hid: false });
    await decided("changed", 20);
    await decide((await hideNew("review")).id, false);
    expect(await hides()).toBe(true);
    // Turned on again a day ago, with what staff put back before that behind it.
    await turn("ai_look_hide");
    await decided("put_back", 20);
    await decide((await hideNew("talk")).id, false);
    expect([await hides(), await stopped()]).toEqual([true, []]);
  });

  it("counting one that only a second look put back", async () => {
    await decided("kept_hidden", 18);
    await decided("put_back", 2);
    await decided("kept_hidden", 1, { thingId: "looked-again", decidedAt: ago(1) });
    await db.$transaction(tx => undoFlag(tx, { kind: "talk", thingId: "looked-again" }, ago(24), rae, new Date()));
    expect([await hides(), (await stopped()).length]).toEqual([false, 1]);
  });

  it("once, when two people decide at the same time", async () => {
    await decided("kept_hidden", 18);
    await decided("put_back", 2);
    const both = [await hideNew("review"), await hideNew("talk")];
    expect(await Promise.all(both.map(({ id }) => decide(id, false)))).toEqual(
      Array(2).fill({ writer, reason: "scam" }),
    );
    expect([await hides(), (await stopped()).length]).toEqual([false, 1]);
  });
});

it.each(kinds)(
  "tells the writer of a %s once, and why, when a person takes it down, and nothing when they leave it up",
  async kind => {
    await POSTS[kind].report();
    expect(await press(kind, "leave-up")).toEqual({ result: { hidden: false } });
    expect(await notices()).toEqual([]);
    await POSTS[kind].report();
    const key = crypto.randomUUID();
    // The same press sent twice is one press, and a new one finds it down.
    expect([await press(kind, "take-down", key), await press(kind, "take-down", key), await press(kind)]).toEqual([
      { result: { hidden: true } },
      { result: { hidden: true } },
      404,
    ]);
    expect(
      await db.moderationNotice.findMany({ select: { userId: true, kind: true, reason: true, studio: true } }),
    ).toEqual([{ userId: writer, kind: "message_taken_down", reason: "scam", studio: false }]);
  },
);

it("hides nothing when any one thing is missing", async () => {
  const shows = async () =>
    expect([(await POSTS.review.read()).hiddenAt, (await held()).length, (await notices()).length]).toEqual([
      null,
      0,
      0,
    ]);
  await POSTS.review.say(BAD);
  // Nobody reported it.
  await look();
  await shows();
  await POSTS.review.report();
  // No AI service.
  await look(createOffDecisions());
  await shows();
  // Turned off.
  await db.staffSwitch.create({
    data: { name: "ai_auto_hide", off: true, why: "Too eager", byId: rae, at: new Date() },
  });
  await look();
  await shows();
  await db.staffSwitch.deleteMany({ where: { name: "ai_auto_hide" } });
  // Not sure enough, or not a no.
  for (const words of ["Hmm [maybe bad: scam]", "Hmm [hard to say]", "Great game"]) {
    await POSTS.review.say(words, new Date());
    expect(await look()).toBe(1);
    await shows();
  }
});

it("hides no page, game or help answer, however sure it is", async () => {
  const { userId: pageUserId } = await db.makerPage.findFirstOrThrow({ where: { listed: true } });
  await db.pageReport.create({ data: { ...reported, reason: "other", userId: rae, pageUserId } });
  await db.gameReport.create({ data: { ...reported, gameId } });
  const before = [await db.makerPage.findMany(), await db.game.findMany()];
  await look({ name: "fake", decide: async () => ({ verdict: "no", sure: 100, saw: "scam", costMicros: 0 }) });
  expect(await db.aiCall.count()).toBe(2);
  expect([await db.makerPage.findMany(), await db.game.findMany()]).toEqual(before);
  expect(await held()).toEqual([]);
});

it("leaves a post alone when its words changed, or a person took it down, while the AI was thinking", async () => {
  await POSTS.review.say(BAD);
  await POSTS.review.report();
  await look(thinking(() => POSTS.review.say("Sorry, I take it back.", new Date())));
  expect((await POSTS.review.read()).hiddenAt).toBeNull();
  await POSTS.review.say(BAD, new Date());
  await look(
    thinking(async () => {
      const { changedAt } = await db.playerReview.findUniqueOrThrow({ where: { id: review } });
      const decision = { action: "take-down", version: changedAt.toISOString(), reason: "scam" } as const;
      expect(
        await moderateReview(
          reviewRepository(),
          { userId: rae, ageBand: "adult" } as never,
          crypto.randomUUID(),
          "review",
          review,
          decision,
          pressBy(rae),
        ),
      ).toMatchObject({ result: { hidden: true } });
    }),
  );
  expect(await POSTS.review.read()).toMatchObject({ hiddenById: rae });
  // Its writer hears from the person alone.
  expect([(await held()).length, await db.reportOutcome.count(), await notices()]).toEqual([
    0,
    1,
    [{ kind: "message_taken_down", reason: "scam" }],
  ]);
  expect((await actions()).filter(action => action !== "ai.decide")).toEqual(["report.post.take_down"]);
});

it("waits for a take-down under way, and then hides nothing", async () => {
  await POSTS.review.say(BAD);
  await POSTS.review.report();
  let looking!: Promise<number>;
  await db.$transaction(
    async tx => {
      await tx.playerReview.update({
        where: { id: review },
        data: { hiddenAt: new Date(), hiddenById: rae, hiddenReason: "other" },
      });
      looking = look();
      await waiting(1);
    },
    { timeout: 20_000 },
  );
  expect(await looking).toBe(1);
  expect(await POSTS.review.read()).toMatchObject({ hiddenById: rae, hiddenReason: "other" });
  expect([await held(), await notices(), await actions()]).toEqual([[], [], ["ai.decide"]]);
});

describe("a decision on a post while an account it is about is being deleted", () => {
  const later = (days: number) => new Date(Date.now() + days * 86_400_000);
  const leave = (userId: string) => beginDeletion(db, userId, null, Date.now(), later(14));
  const status = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).status;
  /**
   * Has two meet over one post. Something else holds it until the first waits for it, and the second waits behind that. When
   * the two take the account and the post in opposite orders, Postgres then ends one of them as a deadlock.
   */
  async function meet<A, B>(id: string, first: () => Promise<A>, second: () => Promise<B>): Promise<[A, B]> {
    let both!: Promise<[A, B]>;
    await db.$transaction(
      async tx => {
        // An id is a review's, a talk's or a help message's.
        await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${id} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "Talk" WHERE id = ${id} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM "HelpMessage" WHERE id = ${id} FOR UPDATE`;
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
  const lockOf = (kind: Kind) => (kind === "reply" ? "hidetalk" : POSTS[kind].id);
  beforeEach(async () => {
    // The reporter took part in both, so their deletion counts both again.
    await db.reviewVote.createMany({
      data: [{ userId: reporter, reviewId: review, helpful: true, votedAt: ago(8) }],
      skipDuplicates: true,
    });
    await db.talkLike.createMany({
      data: [{ userId: reporter, talkId: "hidetalk", likedAt: ago(8) }],
      skipDuplicates: true,
    });
  });
  afterEach(async () => {
    for (const userId of [writer, reporter]) await cancelDeletion(db, userId, new Date());
    expect([await status(writer), await status(reporter)]).toEqual(["active", "active"]);
  });

  it.each(kinds)("the AI hides a %s and tells its writer, who then leaves", async kind => {
    await POSTS[kind].say(BAD);
    await POSTS[kind].report();
    expect(await meet(lockOf(kind), look, () => leave(writer))).toEqual([1, { purgeAfter: expect.any(Date) }]);
    expect(await POSTS[kind].read()).toMatchObject({ hiddenAt: expect.any(Date), hiddenById: null });
    expect([await notices(), await status(writer)]).toEqual([
      [{ kind: "post_hidden", reason: null }],
      "pending_deletion",
    ]);
  });

  it.each(kinds)("our AI hides a new %s by itself and tells its writer, who then leaves", async kind => {
    await mayHide();
    await write(kind);
    expect(await meet(lockOf(kind), lookNew, () => leave(writer))).toEqual([1, { purgeAfter: expect.any(Date) }]);
    expect(await POSTS[kind].read()).toMatchObject({ hiddenAt: expect.any(Date), hiddenById: null });
    expect([await notices(), await status(writer)]).toEqual([
      [{ kind: "post_hidden", reason: null }],
      "pending_deletion",
    ]);
  });

  it.each(kinds)("our AI hides a new %s by itself while a person takes it down, and the first one wins", async kind => {
    for (const first of ["our AI", "a person"]) {
      await clean();
      await mayHide();
      await write(kind);
      await POSTS[kind].report();
      const [a, b] = first === "our AI" ? [lookNew, () => press(kind)] : [() => press(kind), lookNew];
      expect(await meet<unknown, unknown>(lockOf(kind), a, b), first).toEqual(
        first === "our AI" ? [1, 404] : [{ result: { hidden: true } }, 1],
      );
      expect(
        [(await POSTS[kind].read()).hiddenById, (await held()).length, (await notices()).map(({ kind }) => kind)],
        first,
      ).toEqual(first === "our AI" ? [null, 1, ["post_hidden"]] : [rae, 0, ["message_taken_down"]]);
    }
  });

  it("our AI hides a new talk by itself while its writer changes it, and the first one wins", async () => {
    await mayHide();
    await write("talk");
    const change = () =>
      inside(() =>
        editTalk(
          talkRepository(undefined, undefined, createFakeLooker()),
          { userId: writer, ageBand: "adult" },
          crypto.randomUUID(),
          "hidetalk",
          { title: "Tips", body: "All good now" },
        ),
      );
    expect(await meet("hidetalk", lookNew, change)).toEqual([1, 404]);
    expect([(await POSTS.talk.read()).hiddenAt, (await held()).length]).toEqual([expect.any(Date), 1]);
  });

  it.each(kinds)("a person takes a %s down and tells its reporter, who then leaves", async kind => {
    await POSTS[kind].report();
    expect(
      await meet(
        lockOf(kind),
        () => press(kind),
        () => leave(reporter),
      ),
    ).toEqual([{ result: { hidden: true } }, { purgeAfter: expect.any(Date) }]);
    expect(await POSTS[kind].read()).toMatchObject({ hiddenById: rae });
    expect(await db.reportOutcome.findMany({ select: { userId: true, outcome: true } })).toEqual([
      { userId: reporter, outcome: "taken_down" },
    ]);
    expect(await status(reporter)).toBe("pending_deletion");
  });

  it.each(kinds)("a person takes a %s down and tells its writer, who then leaves", async kind => {
    await POSTS[kind].report();
    expect(
      await meet(
        lockOf(kind),
        () => press(kind),
        () => leave(writer),
      ),
    ).toEqual([{ result: { hidden: true } }, { purgeAfter: expect.any(Date) }]);
    expect([await notices(), await status(writer)]).toEqual([
      [{ kind: "message_taken_down", reason: "scam" }],
      "pending_deletion",
    ]);
  });

  it("someone who only liked a reply waits for its talk, as a person who takes the reply down does", async () => {
    const liker = MEMBERS[3].id;
    await db.talkLike.create({ data: { userId: liker, replyId: "hidereply", likedAt: ago(8) } });
    await db.talkReply.update({ where: { id: "hidereply" }, data: { likeCount: 1 } });
    await POSTS.reply.report();
    try {
      expect(
        await meet(
          "hidetalk",
          () => leave(liker),
          () => press("reply"),
        ),
      ).toEqual([{ purgeAfter: expect.any(Date) }, { result: { hidden: true } }]);
      expect(await db.talkReply.findUniqueOrThrow({ where: { id: "hidereply" } })).toMatchObject({
        likeCount: 0,
        hiddenById: rae,
      });
    } finally {
      await cancelDeletion(db, liker, new Date());
      await db.talkLike.deleteMany({ where: { userId: liker } });
    }
  });

  it.each(kinds)("a person puts a hidden %s back and tells its writer, who then leaves", async kind => {
    const { id } = await hide(kind);
    expect(
      await meet(
        lockOf(kind),
        () => decide(id, false),
        () => leave(writer),
      ),
    ).toEqual([{ writer, reason: "scam" }, { purgeAfter: expect.any(Date) }]);
    expect((await notices()).map(({ kind }) => kind)).toEqual(["post_hidden", "post_back"]);
    expect(await status(writer)).toBe("pending_deletion");
  });

  it("the account goes first, and the AI then hides nothing", async () => {
    await POSTS.reply.say(BAD);
    await POSTS.reply.report();
    expect(await meet("hidetalk", () => leave(writer), look)).toEqual([{ purgeAfter: expect.any(Date) }, 1]);
    expect([(await POSTS.reply.read()).hiddenAt, await held(), await notices()]).toEqual([null, [], []]);
  });

  it("asks the person to look again when someone reports the post before it is locked", async () => {
    await POSTS.review.report();
    let pressed!: ReturnType<typeof press>;
    await db.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT id FROM "PlayerReview" WHERE id = ${review} FOR UPDATE`;
        pressed = press("review");
        await waiting(1);
        await tx.reviewReport.create({
          data: { ...reported, userId: MEMBERS[2].id, reviewId: review, onAnswer: false },
        });
      },
      { timeout: 20_000 },
    );
    expect(await pressed).toBe(409);
    expect([(await POSTS.review.read()).hiddenAt, await reports(), await db.reportOutcome.count()]).toEqual([
      null,
      2,
      0,
    ]);
  });

  it("asks the person to look again when someone reports a help message before it is locked, and tells nobody", async () => {
    const { id: messageId } = HELP_MESSAGES.find(({ fromMaker }) => fromMaker)!;
    await db.helpReport.create({ data: { ...reported, messageId } });
    let pressed!: ReturnType<typeof decideHelp>;
    await db.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT id FROM "HelpMessage" WHERE id = ${messageId} FOR UPDATE`;
        pressed = inside(() => decideHelp(pressBy(rae), crypto.randomUUID(), messageId, "take_down", "scam"));
        await waiting(1);
        await tx.helpReport.create({ data: { ...reported, userId: MEMBERS[2].id, messageId } });
      },
      { timeout: 20_000 },
    );
    expect(await pressed).toBe(409);
    expect((await db.helpMessage.findUniqueOrThrow({ where: { id: messageId } })).hiddenAt).toBeNull();
    expect([await db.moderationNotice.count(), await db.reportOutcome.count()]).toEqual([0, 0]);
  });

  it.each([
    ["writer", writer],
    ["reporter", reporter],
  ])("a person takes a help answer down and tells its %s, who then leaves", async (_, who) => {
    const threadId = "hidethread",
      messageId = "hideanswer",
      at = ago(9);
    await db.helpThread.create({
      data: {
        id: threadId,
        gameId,
        userId: reporter,
        topic: "wont_start",
        state: "open",
        madeAt: at,
        lastAt: at,
        messages: { create: { id: messageId, userId: writer, fromMaker: true, words: BAD, madeAt: at } },
      },
    });
    try {
      await db.helpReport.create({ data: { ...reported, messageId } });
      const taken = () => inside(() => decideHelp(pressBy(rae), crypto.randomUUID(), messageId, "take_down", "scam"));
      expect(await meet(messageId, taken, () => leave(who))).toEqual([
        { result: { hidden: true } },
        { purgeAfter: expect.any(Date) },
      ]);
      expect([
        await notices(),
        await db.reportOutcome.findMany({ select: { userId: true, outcome: true } }),
        await status(who),
      ]).toEqual([
        [{ kind: "message_taken_down", reason: "scam" }],
        [{ userId: reporter, outcome: "taken_down" }],
        "pending_deletion",
      ]);
    } finally {
      await db.helpThread.delete({ where: { id: threadId } });
    }
  });

  it("a person keeps a talk hidden while its writer, who reported a reply under it, is purged", async () => {
    const leaving = "leaving",
      talkId = "leavingtalk",
      dates = { madeAt: ago(9), changedAt: ago(9) };
    await db.user.create({ data: { id: leaving, name: "Fern", email: "leaving@example.test" } });
    await db.talk.create({
      data: {
        id: talkId,
        gameId,
        userId: leaving,
        title: "Tips",
        body: BAD,
        hiddenAt: ago(1),
        hiddenReason: "scam",
        ...dates,
      },
    });
    const { id: replyId } = await db.talkReply.create({ data: { talkId, userId: writer, words: "Jump", ...dates } });
    await db.talkReport.create({ data: { ...reported, userId: leaving, replyId } });
    const { id } = await db.heldPost.create({
      data: { kind: "talk", postId: talkId, aiCallId: "none", hiddenAt: ago(1) },
    });
    await leave(leaving);
    const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: leaving, purgedAt: null } });
    expect(
      await meet(
        talkId,
        () => decide(id, true),
        () => finishDeletion(db, request.id, leaving, later(15), "test", [], leavers(false, undefined, db).closeMoney),
      ),
    ).toEqual([{ writer: leaving, reason: "scam" }, true]);
    expect([
      await db.talk.count({ where: { id: talkId } }),
      await db.talkReport.count({ where: { userId: leaving } }),
      await status(leaving),
    ]).toEqual([0, 0, "deleted"]);
    expect(await db.heldPost.findUniqueOrThrow({ where: { id } })).toMatchObject({
      decision: "kept_hidden",
      decidedById: rae,
    });
  });
});

it.each(kinds)("leaves a hidden %s to the Owner while they have a case about its words", async kind => {
  const { id } = await hide(kind),
    before = (await inside(waitingCounts)).held,
    { id: postId } = POSTS[kind];
  await db.$transaction(tx =>
    lockWords(
      tx,
      {
        kind,
        id: postId,
        lockedKey: `locked/words/${kind}/${crypto.randomUUID()}.txt`,
        sentAt: ago(6),
        writerId: writer,
        aiCallId: null,
      },
      new Date(),
    ),
  );
  expect([(await queue()).posts, (await inside(waitingCounts)).held]).toEqual([[], before - 1]);
  expect([await decide(id, true), await decide(id, false)]).toEqual(["gone", "gone"]);
  expect([await POSTS[kind].read(), (await held()).length]).toMatchObject([
    { hiddenAt: expect.any(Date), hiddenById: null },
    1,
  ]);
  // Once the Owner says that it isn't harm, it waits for staff like any other.
  await db.childSafetyCase.updateMany({
    where: { subjectId: postId, notHarmAt: null },
    data: { notHarmAt: new Date(), notHarmById: "owner" },
  });
  expect((await queue()).posts!.map(post => post.id)).toEqual([id]);
  expect(await decide(id, false)).toEqual({ writer, reason: "scam" });
});

it.each(kinds)("counts a report on a %s only while it shows", async kind => {
  const counted = async () => (await inside(waitingCounts)).reports,
    before = await counted();
  await POSTS[kind].report();
  expect(await counted()).toBe(before + 1);
  // Nor while what it answers is down.
  const above =
    kind === "answer"
      ? (data: object) => db.playerReview.update({ where: { id: review }, data })
      : kind === "reply"
        ? (data: object) => db.talk.update({ where: { id: "hidetalk" }, data })
        : null;
  if (above) {
    await above({ hiddenAt: ago(1), hiddenById: rae, hiddenReason: "other" });
    expect(await counted()).toBe(before);
    await above({ hiddenAt: null, hiddenById: null, hiddenReason: null });
  }
  // One that our AI hid waits in Held, and its report is still there.
  await POSTS[kind].say(BAD);
  await look();
  expect([await counted(), await reports(), (await held()).length]).toEqual([before, 1, 1]);
});

it("gives two people deciding at once one answer, and puts back nothing a person hid", async () => {
  const { id } = await hide("review");
  const both = await Promise.all([decide(id, true), decide(id, false)]);
  expect(both.filter(result => result === "gone")).toHaveLength(1);
  expect(await db.reportOutcome.count()).toBe(1);
  // A post a person took down has no open row, and a row alone is not enough.
  await db.playerReview.update({
    where: { id: review },
    data: { hiddenAt: new Date(), hiddenById: rae, hiddenReason: "other" },
  });
  await db.heldPost.create({
    data: { id: "forged", kind: "review", postId: review, aiCallId: "none", hiddenAt: new Date() },
  });
  expect(await decide("forged", false)).toBe("gone");
  expect(await decide("nothing", false)).toBe("gone");
  expect((await POSTS.review.read()).hiddenById).toBe(rae);
});

it("keeps the call and what it cost when the hiding goes wrong, and goes on with the others", async () => {
  for (const kind of ["review", "talk"] as const) {
    await POSTS[kind].say(BAD);
    await POSTS[kind].report();
  }
  await db.$executeRaw`ALTER TABLE "HeldPost" ADD CONSTRAINT "test_no_review" CHECK (kind <> 'review') NOT VALID`;
  try {
    await expect(
      look({
        name: "vendor",
        most: () => 7,
        decide: async ask => ({ ...(await createFakeDecisions().decide(ask)), costMicros: 7 }),
      }),
    ).rejects.toThrow("went wrong for 1 of 2 cases");
  } finally {
    await db.$executeRaw`ALTER TABLE "HeldPost" DROP CONSTRAINT "test_no_review"`;
  }
  expect(
    (await db.aiCall.findMany({ select: { costMicros: true } })).map(({ costMicros }) => Number(costMicros)),
  ).toEqual([7, 7]);
  expect([(await POSTS.review.read()).hiddenAt, (await POSTS.talk.read()).hiddenAt]).toEqual([null, expect.any(Date)]);
  expect(await notices()).toHaveLength(1);
  // The review waits for a person, with what the AI said.
  expect([await look(), (await held()).map(({ kind }) => kind)]).toEqual([0, ["talk"]]);
});

it("shows and counts the ones that wait, however many were deleted before them", async () => {
  const before = (await inside(waitingCounts)).held;
  const { id } = await hide("review");
  await db.heldPost.createMany({
    data: Array.from({ length: 130 }, (_, n) => ({
      kind: (["review", "answer", "talk", "reply"] as const)[n % 4]!,
      postId: "gone" + n,
      aiCallId: "none",
      hiddenAt: ago(50),
    })),
  });
  expect((await queue()).posts!.map(post => post.id)).toEqual([id]);
  expect((await inside(waitingCounts)).held).toBe(before + 1);
});

it("leaves out one deleted while the list was being read", async () => {
  await hide("answer");
  expect((await queue()).posts).toHaveLength(1);
  const { reviewId, userId, words, madeAt, changedAt } = await db.reviewAnswer.findUniqueOrThrow({
    where: { reviewId: review },
  });
  const deleting = db.$extends({
    query: {
      heldPost: {
        async findMany({ args, query }) {
          const rows = await query(args);
          await db.reviewAnswer.delete({ where: { reviewId } });
          return rows;
        },
      },
    },
  });
  expect((await queue("", deleting)).posts).toEqual([]);
  await db.reviewAnswer.create({ data: { reviewId, userId, words, madeAt, changedAt } });
});

it("lists them in Held with what the AI found, and leaves out one its writer deleted", async () => {
  const { id } = await hide("talk");
  const { name } = await db.user.findUniqueOrThrow({ where: { id: writer } });
  const row = {
    id,
    postId: expect.any(String),
    version: expect.any(String),
    kind: "talk",
    name,
    game: GAMES[0].name,
    title: "Tips",
    words: BAD,
    since: expect.any(String),
    ai: { state: "sure", verdict: "no", saw: "scam" },
    reported: true,
    own: null,
  };
  expect((await queue()).posts).toEqual([row] as never);
  expect(await queue("?show=posts")).toMatchObject({ show: "posts", rows: [], posts: [row] });
  expect((await queue("?show=links")).posts).toEqual([]);
  expect(JSON.stringify((await queue()).posts)).not.toContain(reporter);
  await db.heldPost.update({ where: { id }, data: { postId: "deleted" } });
  expect((await queue()).posts).toEqual([]);
});
