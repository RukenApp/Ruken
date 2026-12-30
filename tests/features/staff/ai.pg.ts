import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, HELP_MESSAGES, MAKERS, MEMBERS, REVIEWS, seed, STUDIO_GAMES } from "../../../scripts/seed-preview.ts";
import { makerPage } from "../../../src/features/profiles/profiles.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { lookAtCases } from "../../../src/features/staff/staff.ts";
import { chicagoStartOf } from "../../../src/lib/chicago-day.ts";
import { chicagoDayOf, systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeDecisions, createOffDecisions, type Decisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The hourly look at open cases, and what staff read of it (staff spec, sections 6.1 to 6.4). The AI writes its own call and
// its own line. It changes nothing else.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  rae = "rae",
  { id: review } = REVIEWS[0],
  { id: gameId, slug } = GAMES[0],
  { id: pageUserId, handle } = MAKERS[0];
const message = HELP_MESSAGES.find(({ fromMaker }) => fromMaker)!.id,
  reporter = MEMBERS[1].id;
const waiting = STUDIO_GAMES.find(({ state }) => state === "waiting")!;
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);
let database: TestDatabase, db: TestDatabase["prisma"], asked: Parameters<Decisions["decide"]>[0][];

/** The fake, and what it was asked. */
const listening = (answer?: Partial<Awaited<ReturnType<Decisions["decide"]>>>): Decisions => ({
  name: "fake",
  decide: async ask => {
    asked.push(ask);
    return { ...(await createFakeDecisions().decide(ask)), ...answer };
  },
});
/** A service that costs money: what it says an ask can cost, and what it then costs. */
const paid = (most: number, costMicros = most): Decisions => ({
  ...listening({ costMicros }),
  name: "vendor",
  most: () => most,
});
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
const look = (decisions = listening()) =>
  inside(() =>
    lookAtCases({ ai: { decisions, writer: createOffWriter() }, files: new MemoryFileStore(), play: {} as never }),
  );
async function open(path: string, params: object = {}, decisions: Decisions = createFakeDecisions()) {
  const { load } = await import(`../../../src/routes/staff/${path}/+page.server.ts`);
  const root = {
    files: new MemoryFileStore(),
    looks: { postLockSince: null },
    ai: { decisions, writer: createOffWriter() },
    play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
  };
  return (
    await inside<{ view: Record<string, unknown> }>(() =>
      load({
        url: new URL(origin),
        params,
        locals: {
          root,
          viewer: { userId: rae, ageBand: "adult" },
          staff: { userId: rae, sessionId: "rae-staff", job: "checker", ticks: [], firstWeek: false, solo: false },
        },
      }),
    )
  ).view;
}
const reported = (madeAt = ago(5)) => ({ userId: reporter, reason: "other" as const, madeAt, changedAt: madeAt });
const reportReview = (reviewId = review) =>
  db.reviewReport.create({ data: { ...reported(), reviewId, onAnswer: false } });
const say = (words: string, changedAt = ago(6)) =>
  db.playerReview.update({ where: { id: review }, data: { words, changedAt } });
const checkGames = (on: boolean) => db.staffSwitch.updateMany({ where: { name: "ai_game_check" }, data: { off: !on } });
const setLimit = (limitMicros: bigint) => db.aiBudget.updateMany({ data: { limitMicros } });
const written = async () => [await db.aiCall.count(), await db.staffRecord.count()];

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.user.create({
    data: {
      id: rae,
      name: "Rae",
      email: "rae@example.test",
      staffAssignments: { create: rolesOf("checker").map(role => ({ role })) },
    },
  });
  await atWork(db, rae, "checker");
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  asked = [];
  // The preview brings reports and calls of its own.
  for (const table of [db.gameReport, db.pageReport, db.reviewReport, db.talkReport, db.helpReport] as {
    deleteMany(): Promise<unknown>;
  }[])
    await table.deleteMany();
  await db.$executeRaw`ALTER TABLE "StaffRecord" DISABLE TRIGGER USER`;
  await db.$executeRaw`ALTER TABLE "AiCall" DISABLE TRIGGER USER`;
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall" CASCADE`;
  await db.$executeRaw`ALTER TABLE "AiCall" ENABLE TRIGGER USER`;
  await db.$executeRaw`ALTER TABLE "StaffRecord" ENABLE TRIGGER USER`;
  await db.aiHold.deleteMany();
  await checkGames(false);
  await setLimit(5_000_000n);
  await say("I loved the last jump.");
});

it("does nothing at all with no AI service", async () => {
  await reportReview();
  expect(await look(createOffDecisions())).toBe(0);
  expect(await written()).toEqual([0, 0]);
});

it("keeps one call and one line for each case it looks at, and changes nothing about the case", async () => {
  await say("Send me your password. [maybe bad: scam]");
  await reportReview();
  const before = await db.playerReview.findUniqueOrThrow({ where: { id: review } });
  expect(await look()).toBe(1);
  expect(asked).toEqual([
    { purpose: "post", rule: expect.any(String), text: "review: Send me your password. [maybe bad: scam]" },
  ]);
  const call = await db.aiCall.findFirstOrThrow();
  expect(call).toMatchObject({
    port: "decisions",
    adapter: "fake",
    purpose: "post",
    subjectKind: "review",
    subjectId: review,
    verdict: "no",
    sure: 75,
    answer: "scam",
  });
  expect(await db.staffRecord.findMany()).toMatchObject([
    {
      actor: "ai",
      actorId: null,
      action: "ai.decide",
      room: "reports",
      subjectKind: "review",
      subjectId: review,
      aiCallId: call.id,
    },
  ]);
  expect(await db.playerReview.findUniqueOrThrow({ where: { id: review } })).toEqual(before);
  expect(await db.reviewReport.count()).toBe(1);
  expect(
    JSON.stringify([{ ...call, costMicros: Number(call.costMicros) }, await db.staffRecord.findMany()]),
  ).not.toContain("password");
});

it("asks about a case once, and again when its words change", async () => {
  await reportReview();
  expect([await look(), await look()]).toEqual([1, 0]);
  await say("Now it says something else.", new Date());
  expect(await look()).toBe(1);
  expect(asked.at(-1)!.text).toBe("review: Now it says something else.");
  expect(await written()).toEqual([2, 2]);
});

it("asks again about a page or a game that changed after it was reported, and not for being looked at", async () => {
  await db.pageReport.create({ data: { ...reported(), pageUserId } });
  await db.gameReport.create({ data: { ...reported(), gameId } });
  await db.makerPage.update({ where: { userId: pageUserId }, data: { oneLine: "Free coins [clearly bad: scam]" } });
  await db.game.update({ where: { id: gameId }, data: { about: "Win coins [clearly bad: scam]" } });
  const found = async () => [
    ...((await open("reports")).rows as { kind: string; seen?: string }[])
      .map(({ kind, seen }) => kind + " " + seen)
      .sort(),
    (await open("reports/page/[handle]", { handle })).ai,
    (await open("reports/[slug]", { slug })).ai,
  ];
  const bad = { state: "sure", verdict: "no", saw: "scam" },
    none = { state: "none" };
  expect([await look(), await look()]).toEqual([2, 0]);
  expect(await found()).toEqual(["game serious", "page serious", bad, bad]);
  // Someone looks at the page.
  const { views } = await db.makerPage.findUniqueOrThrow({ where: { userId: pageUserId } });
  expect(await inside(() => makerPage(handle, null))).not.toBeNull();
  expect((await db.makerPage.findUniqueOrThrow({ where: { userId: pageUserId } })).views).toBe(views + 1);
  expect(await look()).toBe(0);

  const later = new Date(Date.now() + 1);
  await db.makerPage.update({
    where: { userId: pageUserId },
    data: { oneLine: "I make jumping games.", updatedAt: later },
  });
  await db.game.update({ where: { id: gameId }, data: { about: "A jumping game.", changedAt: later } });
  await Bun.sleep(5);
  expect(await found()).toEqual(["game undefined", "page undefined", none, none]);
  expect([await look(), await look()]).toEqual([2, 0]);
  expect(await found()).toEqual([
    "game fine",
    "page fine",
    ...Array(2).fill({ state: "sure", verdict: "fine", saw: "" }),
  ]);

  // A changed link counts, and so does a person saying yes to a change that was held.
  const { id: pageId } = await db.makerPage.findUniqueOrThrow({ where: { userId: pageUserId } });
  const link = await db.pageLink.create({
    data: { pageId, kind: "link", title: "My site", url: "https://example.com/", position: 90 },
  });
  const { livePullId } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await db.gameReview.create({
    data: { gameId, pullId: livePullId!, staffUserId: rae, decision: "accepted", decidedAt: new Date() },
  });
  await Bun.sleep(5);
  expect(await found()).toEqual(["game undefined", "page undefined", none, none]);
  await db.pageLink.delete({ where: { id: link.id } });
});

const down: Decisions = {
  name: "fake",
  decide: async () => {
    throw new Error("down");
  },
};
it("counts a call that got no answer, says nothing of it, and asks about that case again", async () => {
  await reportReview();
  expect(await look(down)).toBe(1);
  expect(await db.aiCall.findMany()).toMatchObject([
    { purpose: "post", subjectKind: "review", subjectId: review, verdict: null, sure: null, answer: null },
  ]);
  expect(await db.staffRecord.count()).toBe(0);
  expect((await open("reports/post/[kind=post]/[id=id]", { kind: "review", id: review })).ai).toEqual({
    state: "none",
  });
  expect([await look(), await look()]).toEqual([1, 0]);
  expect(await written()).toEqual([2, 1]);
});

it("counts a run that goes past midnight in the day it began, so what it set aside and what it spent agree", async () => {
  const people = Array.from({ length: 6 }, (_, i) => "night" + i);
  await db.user.createMany({ data: people.map(id => ({ id, name: id, email: id + "@example.test" })) });
  await db.playerReview.createMany({
    data: people.map(id => ({
      id,
      gameId,
      userId: id,
      stars: 1,
      words: "Too dark",
      playedSeconds: 1200,
      madeAt: ago(9),
      changedAt: ago(9),
    })),
  });
  await db.reviewReport.createMany({ data: people.map(reviewId => ({ ...reported(), reviewId, onAnswer: false })) });
  const midnight = chicagoStartOf(chicagoDayOf(Date.now() + 86_400_000))!.getTime();
  let at = midnight - 1_000;
  const clock = { ...systemClock, epochMs: () => at };
  const night: Decisions = {
    ...paid(20),
    decide: async ask => {
      at = midnight + 1_000;
      return { ...(await createFakeDecisions().decide(ask)), costMicros: 20 };
    },
  } as Decisions;
  const run = () =>
    inside(() =>
      lookAtCases(
        { ai: { decisions: night, writer: createOffWriter() }, files: new MemoryFileStore(), play: {} as never },
        clock,
      ),
    );
  try {
    // A day may use 100, so five fit. The sixth waits, though it is the next day by then.
    await db.aiBudget.updateMany({ data: { limitMicros: 1_000n, spentMicros: 0n } });
    expect(await run()).toBe(5);
    expect((await db.aiCall.findMany()).map(call => call.at.getTime())).toEqual(Array(5).fill(midnight - 1_000));
    expect(await run()).toBe(1);
  } finally {
    await db.playerReview.deleteMany({ where: { id: { in: people } } });
    await db.user.deleteMany({ where: { id: { in: people } } });
  }
});

it("counts all it set aside when a service that costs money gives no answer", async () => {
  await reportReview();
  const spent = async () => (await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } })).spentMicros,
    before = await spent();
  expect(
    await look({
      name: "vendor",
      most: () => 300,
      decide: async () => {
        throw new Error("down");
      },
    }),
  ).toBe(1);
  expect(await db.aiCall.findMany()).toMatchObject([{ adapter: "vendor", verdict: null, costMicros: 300n }]);
  expect([(await spent()) - before, await db.aiHold.count()]).toEqual([300n, 0]);
});

it("leaves a case to a person after three calls with no answer, until it changes", async () => {
  await reportReview();
  expect([await look(down), await look(down), await look(down), await look(down), await look()]).toEqual([
    1, 1, 1, 0, 0,
  ]);
  await say("Now it says something else.", new Date());
  expect([await look(), await look()]).toEqual([1, 0]);
  expect(await written()).toEqual([4, 1]);
});

it("keeps what it found on the others when one case goes wrong, and then says so", async () => {
  await reportReview();
  await db.gameReport.create({ data: { ...reported(ago(4)), gameId } });
  // The review waits the longest, so it goes first.
  await db.$executeRaw`ALTER TABLE "AiCall" ADD CONSTRAINT "test_no_review" CHECK ("subjectKind" <> 'review') NOT VALID`;
  try {
    await expect(look()).rejects.toThrow("The staff AI's look went wrong for 1 of 2 cases.");
    expect(await db.aiCall.findMany({ select: { subjectKind: true } })).toEqual([{ subjectKind: "game" }]);
    // What was set aside for the review stays so, until it is counted as spent.
    expect(await db.aiHold.count()).toBe(1);
  } finally {
    await db.$executeRaw`ALTER TABLE "AiCall" DROP CONSTRAINT "test_no_review"`;
  }
  // The next look isn't kept out by the one that went wrong, and asks only about what is still open.
  expect([await look(), await look()]).toEqual([1, 0]);
});

it("asks once when two looks run at once, and again after one that broke off", async () => {
  await reportReview();
  let second = -1;
  const during: Decisions = {
    name: "fake",
    decide: async ask => {
      second = await look();
      return createFakeDecisions().decide(ask);
    },
  };
  expect(await look(during)).toBe(1);
  expect([second, asked.length]).toEqual([0, 0]);
  expect(await written()).toEqual([1, 1]);
  await say("Now it says something else.", new Date());
  const left = (minutes: number) =>
    db.rateLimit.create({
      data: { id: "turn", key: "api:staff-ai", count: 1, lastRequest: BigInt(Date.now() - minutes * 60_000) },
    });
  await left(14);
  expect(await look()).toBe(0);
  await db.rateLimit.deleteMany({ where: { key: "api:staff-ai" } });
  await left(16);
  expect(await look()).toBe(1);
});

it("looks at every kind of report, and at games sent in while its switch is on", async () => {
  await reportReview();
  await db.gameReport.create({ data: { ...reported(), gameId } });
  await db.pageReport.create({ data: { ...reported(), pageUserId } });
  await db.helpReport.create({ data: { ...reported(), messageId: message } });
  const { id } = await db.talk.create({
    data: { gameId, userId: rae, title: "Tips", body: "Any?", madeAt: ago(9), changedAt: ago(9) },
  });
  await db.talkReport.create({ data: { ...reported(), talkId: id } });
  expect(await look()).toBe(5);
  const kinds = async () =>
    (await db.aiCall.findMany({ select: { purpose: true, subjectKind: true } }))
      .map(({ purpose, subjectKind }) => purpose + " " + subjectKind)
      .sort();
  expect(await kinds()).toEqual(["post review", "post talk", "report game", "report message", "report page"]);
  await checkGames(true);
  expect(await look()).toBeGreaterThan(0);
  expect(await kinds()).toContain("game game");
  expect(await db.staffRecord.count({ where: { room: "games", action: "ai.decide", subjectId: waiting.id } })).toBe(1);
});

it("never sends a phone number, an email, a birth date or who anyone is", async () => {
  await say("Call +1 312 555 0101 or write to kid@example.com. I was born 2012-04-09.");
  await reportReview();
  await db.pageReport.create({ data: { ...reported(), note: "A note from who reported it", pageUserId } });
  await checkGames(true);
  await look();
  const sent = JSON.stringify(asked);
  for (const secret of [
    "555",
    "kid@",
    "2012-04-09",
    "A note from",
    reporter,
    pageUserId,
    review,
    ...[...MAKERS, ...MEMBERS].flatMap(({ email, phoneNumber, adultOn }) => [email, phoneNumber, adultOn]),
  ])
    expect(sent).not.toContain(secret);
  expect(sent).toContain("•••");
});

it("sends the links of a reported page only while its owner is an adult, and never when nobody knows", async () => {
  const { id: pageId } = await db.makerPage.findUniqueOrThrow({ where: { userId: pageUserId } }),
    { adultOn } = await db.user.findUniqueOrThrow({ where: { id: pageUserId } });
  const link = await db.pageLink.create({
    data: { pageId, kind: "link", title: "My shop", url: "https://example.com/shop", position: 90 },
  });
  await db.pageReport.create({ data: { ...reported(), pageUserId } });
  try {
    for (const [birthday, goes] of [
      ["2000-01-01", true],
      ["2099-01-01", false],
      [null, false],
    ] as const) {
      await db.user.update({ where: { id: pageUserId }, data: { adultOn: birthday && new Date(birthday) } });
      // The page changed since, so it is looked at again.
      await db.makerPage.update({ where: { userId: pageUserId }, data: { updatedAt: new Date(Date.now() + 1) } });
      await Bun.sleep(5);
      asked = [];
      expect(await look()).toBe(1);
      expect(
        [asked[0]!.text.includes("My shop"), asked[0]!.text.includes("example.com/shop")],
        String(birthday),
      ).toEqual([goes, goes]);
    }
  } finally {
    await db.user.update({ where: { id: pageUserId }, data: { adultOn } });
    await db.pageLink.delete({ where: { id: link.id } });
  }
});

it("stops before a day's share or the month's limit is passed, and at 50 in one go", async () => {
  await db.user.createMany({
    data: Array.from({ length: 60 }, (_, i) => ({ id: "many" + i, name: "Many " + i, email: `many${i}@example.test` })),
  });
  await db.playerReview.createMany({
    data: Array.from({ length: 60 }, (_, i) => ({
      id: "manyreview" + i,
      gameId,
      userId: "many" + i,
      stars: 1,
      words: "Too hard " + i,
      playedSeconds: 1200,
      madeAt: ago(9),
      changedAt: ago(9),
    })),
  });
  await db.reviewReport.createMany({
    data: Array.from({ length: 60 }, (_, i) => ({
      ...reported(ago(100 - i)),
      reviewId: "manyreview" + i,
      onAnswer: false,
    })),
  });
  await setLimit(0n);
  expect(await look()).toBe(0);
  // A day may use a tenth, so a third call at 4 would pass it.
  await db.aiBudget.updateMany({ data: { limitMicros: 100n, spentMicros: 0n } });
  expect([await look(paid(4)), await look(paid(4))]).toEqual([2, 0]);
  await db.aiBudget.updateMany({ data: { limitMicros: 1_000n, spentMicros: 989n } });
  expect([await look(paid(4, 1)), await look(paid(4, 1)), await look(paid(4))]).toEqual([2, 2, 1]);
  expect(asked.map(({ text }) => text)).toEqual([0, 1, 2, 3, 4, 5, 6].map(i => "review: Too hard " + i));
  expect([
    (await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } })).spentMicros,
    await db.aiHold.count(),
  ]).toEqual([997n, 0]);
  await setLimit(5_000_000n);
  expect([await look(), await look()]).toEqual([50, 3]);
  await db.playerReview.deleteMany({ where: { id: { startsWith: "manyreview" } } });
  await db.user.deleteMany({ where: { id: { startsWith: "many" } } });
});

it("asks about no more games once their check is turned off while it looks", async () => {
  await db.user.createMany({
    data: Array.from({ length: 5 }, (_, i) => ({
      id: "early" + i,
      name: "Early " + i,
      email: `early${i}@example.test`,
    })),
  });
  await db.playerReview.createMany({
    data: Array.from({ length: 5 }, (_, i) => ({
      id: "earlyreview" + i,
      gameId,
      userId: "early" + i,
      stars: 1,
      words: "Too hard " + i,
      playedSeconds: 1200,
      madeAt: ago(9),
      changedAt: ago(9),
    })),
  });
  // They have waited longest, so they are the first five and every game comes after.
  await db.reviewReport.createMany({
    data: Array.from({ length: 5 }, (_, i) => ({
      ...reported(new Date(i)),
      reviewId: "earlyreview" + i,
      onAnswer: false,
    })),
  });
  await reportReview();
  await checkGames(true);
  const { decide } = listening();
  // The later report is still looked at, and no game is.
  expect(
    await look({
      name: "fake",
      decide: async ask => {
        await checkGames(false);
        return decide(ask);
      },
    }),
  ).toBe(6);
  expect(asked.map(({ purpose }) => purpose)).toEqual(Array(6).fill("post"));
  await checkGames(true);
  await look();
  expect(asked.slice(6).map(({ purpose }) => purpose)).toContain("game");
  await db.playerReview.deleteMany({ where: { userId: { startsWith: "early" } } });
  await db.user.deleteMany({ where: { id: { startsWith: "early" } } });
});

it("sorts the reports by what it found, and says so on each case", async () => {
  await reportReview();
  await db.gameReport.create({ data: { ...reported(ago(8)), gameId } });
  await db.pageReport.create({ data: { ...reported(ago(1)), pageUserId } });
  const rows = async () =>
    ((await open("reports")).rows as { kind: string; seen?: string }[]).map(({ kind, seen }) => [kind, seen]);
  expect(await rows()).toEqual([
    ["game", undefined],
    ["review", undefined],
    ["page", undefined],
  ]);
  expect((await open("reports/page/[handle]", { handle })).ai).toEqual({ state: "none" });
  await db.makerPage.update({ where: { userId: pageUserId }, data: { oneLine: "Free coins [clearly bad: scam]" } });
  await say("Hmm. [maybe bad: hateful]");
  await look();
  expect(await rows()).toEqual([
    ["page", "serious"],
    ["review", "look"],
    ["game", "fine"],
  ]);
  expect((await open("reports/page/[handle]", { handle })).ai).toEqual({ state: "sure", verdict: "no", saw: "scam" });
  expect((await open("reports/post/[kind=post]/[id=id]", { kind: "review", id: review })).ai).toEqual({
    state: "fairly",
    verdict: "no",
    saw: "hateful",
  });
  expect((await open("reports/[slug]", { slug })).ai).toEqual({ state: "sure", verdict: "fine", saw: "" });
  // Once the words change, what it said about the old ones is gone.
  await say("Hello.", new Date(Date.now() + 1000));
  expect((await open("reports/post/[kind=post]/[id=id]", { kind: "review", id: review })).ai).toEqual({
    state: "none",
  });
});

it("looks at both sides of a help chat, and says so in the queue", async () => {
  const asks = HELP_MESSAGES.find(({ fromMaker }) => !fromMaker)!.id;
  for (const messageId of [message, asks]) await db.helpReport.create({ data: { ...reported(), messageId } });
  await look();
  const rows = (await open("reports")).rows as { kind: string; seen?: string }[];
  expect(rows.map(({ kind, seen }) => [kind, seen]).sort()).toEqual([
    ["maker", "fine"],
    ["player", "fine"],
  ]);
  expect((await open("reports/help/[id=id]", { id: asks })).ai).toEqual({ state: "sure", verdict: "fine", saw: "" });
});

it("shows what it found on a waiting game and on a help answer, and says when it is resting", async () => {
  await db.helpReport.create({ data: { ...reported(), messageId: message } });
  const game = (decisions?: Decisions) => open("games/[slug]", { slug: waiting.slug }, decisions);
  expect((await game()).ai).toEqual({ state: "none" });
  expect((await game(createOffDecisions())).ai).toEqual({ state: "off" });
  await setLimit(0n);
  expect((await game()).ai).toEqual({ state: "limit" });
  await setLimit(5_000_000n);
  await checkGames(true);
  // At 95 it would send the game back by itself, and nothing would be waiting.
  await look(listening({ verdict: "no", sure: 94, saw: "wont_start" }));
  expect((await game()).ai).toEqual({ state: "sure", verdict: "no", saw: "wont_start" });
  // What it already found stays when it rests.
  expect((await game(createOffDecisions())).ai).toEqual({ state: "sure", verdict: "no", saw: "wont_start" });
  expect(
    ((await open("games")).waiting as { game: string; seen?: string }[]).find(({ game }) => game === waiting.slug),
  ).toMatchObject({ seen: "serious" });
  expect((await open("reports/help/[id=id]", { id: message })).ai).toMatchObject({ state: "sure" });
});
