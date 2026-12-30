import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import {
  askAboutLine,
  keepAnswer,
  moneyQuestions,
  questionsToAnswer,
} from "../../../src/features/money/store/questions.ts";
import { moneyPage, statementPage } from "../../../src/features/money/store/statements.ts";
import { appendRecord } from "../../../src/features/record/record.ts";
import { POST } from "../../../src/routes/api/money/questions/+server.ts";
import { asRequest } from "../../support/books.ts";
import { aStatement } from "../../support/statement.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Asking about a line of a statement: who may, about what, for how long and how often, and whose questions are whose.

let database: TestDatabase, db: TestDatabase["prisma"], maker: string, other: string, id: string;
/** Final on December 10, so the last day to ask is March 10. */
const FINAL = new Date("2026-12-10T18:00:00Z"),
  SOON = "2026-12-11T18:00:00Z";
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.statementQuestion.deleteMany();
  [maker, other] = [await createUser(db), await createUser(db)];
  id = await aStatement(db, { maker, other, period: "2026-11", finalAt: FINAL });
});

const asks = (userId: string, line: string, says = "Why so few?", at = SOON, statement = id) =>
  asRequest(db, () => askAboutLine(userId, { statement, line, says }, new TestClock(at)));
const reads = async (userId: string, at = SOON) =>
  (await asRequest(db, () => statementPage(id, userId, new TestClock(at))))!;
/** The questions this person on staff finds. */
const waiting = async (reader: string) => (await asRequest(db, () => moneyQuestions(reader))).rows;
/** Answers every question that waits. */
const answers = async (answer = "Four fans paid that month.") => {
  for (const one of await db.statementQuestion.findMany({ where: { answeredAt: null } }))
    await db.$transaction(tx => keepAnswer(tx, one.id, answer, "staff", new Date("2026-12-12T18:00:00Z")));
};

it("asks about a line and about someone's part, once until it is answered", async () => {
  expect([
    await asks(maker, "fans"),
    await asks(maker, "fans"),
    await asks(maker, "fans", "And why is it late?"),
    await asks(maker, "person:1", undefined, "2026-12-11T18:00:01Z"),
  ]).toEqual(["sent", "sent", "asked", "sent"]);
  expect((await reads(maker)).questions).toEqual([
    { line: "fans", says: "Why so few?", answer: null, answeredOn: null },
    { line: "person:1", says: "Why so few?", answer: null, answeredOn: null },
  ]);
  await answers();
  expect(await asks(maker, "fans", "And why is it late?", "2026-12-13T18:00:00Z")).toBe("sent");
  expect((await reads(maker)).questions.filter(({ line }) => line === "fans")).toEqual([
    { line: "fans", says: "Why so few?", answer: "Four fans paid that month.", answeredOn: "2026-12-12" },
    { line: "fans", says: "And why is it late?", answer: null, answeredOn: null },
  ]);
});

it("shows nobody the questions of someone else who shares it", async () => {
  expect([await asks(maker, "fans"), await asks(other, "fans", "Is this mine?")]).toEqual(["sent", "sent"]);
  expect((await reads(other)).questions.map(({ says }) => says)).toEqual(["Is this mine?"]);
  expect((await reads(maker)).questions.map(({ says }) => says)).toEqual(["Why so few?"]);
});

it("has no statement for a stranger, no line that isn't on it, and no question from an account that is closing", async () => {
  const stranger = await createUser(db);
  expect([
    await asks(stranger, "fans"),
    await asks(maker, "sales:one"),
    await asks(maker, "person:2"),
    await asks(maker, "fans", "Why?", SOON, "a".repeat(24)),
  ]).toEqual([null, null, null, null]);
  await db.user.update({ where: { id: maker }, data: { status: "pending_deletion" } });
  expect(await asks(maker, "fans")).toBeNull();
  expect(await db.statementQuestion.count()).toBe(0);
});

it("takes the last question on the 90th day, in Chicago", async () => {
  const last = "2027-03-11T05:59:59Z",
    over = "2027-03-11T06:00:00Z";
  expect([(await reads(maker, last)).mayAsk, await asks(maker, "fans", "Why?", last)]).toEqual([true, "sent"]);
  expect([(await reads(maker, over)).mayAsk, await asks(maker, "fix:one", "Why?", over)]).toEqual([false, "late"]);
});

it("takes ten a day from one person, and more on the next", async () => {
  const at = new Date("2026-12-11T06:00:00Z"),
    before = new Date("2026-12-11T05:59:59Z"),
    row = { statementId: id, userId: maker, says: "Why?", answer: "Because.", answeredById: "staff", answeredAt: at };
  await db.statementQuestion.createMany({
    data: [
      ...Array.from({ length: 9 }, (_, n) => ({ ...row, lineKey: "old:" + n, askedAt: at })),
      { ...row, lineKey: "old:before", askedAt: before },
    ],
  });
  expect([await asks(maker, "fans"), await asks(maker, "fix:one"), await asks(other, "fix:one")]).toEqual([
    "sent",
    "many",
    "sent",
  ]);
  expect(await asks(maker, "fix:one", "Why?", "2026-12-12T06:00:00Z")).toBe("sent");
});

it("keeps only the tenth of two about two lines that are sent at once", async () => {
  const at = new Date("2026-12-11T06:00:00Z");
  await db.statementQuestion.createMany({
    data: Array.from({ length: 9 }, (_, n) => ({
      statementId: id,
      userId: maker,
      says: "Why?",
      answer: "Because.",
      answeredById: "staff",
      answeredAt: at,
      lineKey: "old:" + n,
      askedAt: at,
    })),
  });
  expect((await Promise.all([asks(maker, "fans"), asks(maker, "fix:one")])).sort()).toEqual(["many", "sent"]);
  expect(await db.statementQuestion.count({ where: { userId: maker } })).toBe(10);
});

it("keeps one of two that are sent at once", async () => {
  expect((await Promise.all([asks(maker, "fans", "One?"), asks(maker, "fans", "Two?")])).sort()).toEqual([
    "asked",
    "sent",
  ]);
  expect(await db.statementQuestion.count()).toBe(1);
});

it("gives staff the ones that wait, the longest first and the reader's own last, with the statement and everyone whose money it is", async () => {
  await asks(other, "person:1", "Is this mine?", "2026-12-12T18:00:00Z");
  await asks(maker, "fans");
  expect(await asRequest(db, questionsToAnswer)).toBe(2);
  const [first, second] = await waiting("staff");
  expect([first!.says, second!.says]).toEqual(["Why so few?", "Is this mine?"]);
  expect(first).toMatchObject({
    userId: maker,
    name: "Person",
    line: "fans",
    whose: [maker, other],
    theirs: true,
    statement: {
      month: "2026-11",
      cents: 780,
      people: [
        { key: "person:0", percent: 60, cents: 468 },
        { key: "person:1", percent: 40, cents: 312 },
      ],
    },
  });
  expect(second!.theirs).toBe(false);
  // A page full of older ones that this reader can't answer hides nobody's.
  const row = { statementId: id, userId: maker, says: "Mine?", askedAt: new Date("2026-12-01T18:00:00Z") },
    third = await createUser(db);
  await db.statementQuestion.createMany({
    data: Array.from({ length: 25 }, (_, n) => ({ ...row, lineKey: "old:" + n })),
  });
  const elsewhere = await aStatement(db, { maker: third, period: "2026-11", finalAt: FINAL });
  expect(await asks(third, "fans", "And mine?", SOON, elsewhere)).toBe("sent");
  for (const reader of [maker, other]) {
    const shown = await waiting(reader);
    expect([shown.length, shown[0]!.says, shown.slice(1).every(({ whose }) => whose.includes(reader))]).toEqual([
      20,
      "And mine?",
      true,
    ]);
  }
  expect((await waiting("staff")).some(({ says }) => says === "And mine?")).toBe(false);
  await answers();
  expect([await asRequest(db, questionsToAnswer), await waiting("staff")]).toEqual([0, []]);
});

it("leaves out only the questions about a statement that isn't as it was written, however many wait before the others", async () => {
  await db.ledgerPeriod.createMany({
    data: { period: "2026-10", state: "final", closedAt: FINAL, finalAt: FINAL },
    skipDuplicates: true,
  });
  const { id: broken } = await db.statement.create({
    data: { makerUserId: maker, period: "2026-10", document: { people: [{ userId: maker }] }, totalsHash: "another" },
  });
  await db.statementQuestion.createMany({
    data: Array.from({ length: 25 }, (_, n) => ({
      statementId: broken,
      userId: maker,
      lineKey: "old:" + n,
      says: "Old?",
      askedAt: new Date("2026-12-01T18:00:00Z"),
    })),
  });
  await asks(other, "fans");
  for (const reader of ["staff", maker]) {
    const { rows, missing } = await asRequest(db, () => moneyQuestions(reader));
    expect([rows.map(({ says }) => says), missing]).toEqual([["Why so few?"], { statements: [broken], questions: 25 }]);
  }
  expect(await asRequest(db, questionsToAnswer)).toBe(26);
});

it("asks about money that is held, while it is and only for whoever has a part in it", async () => {
  const hold = async (more: { period?: string; at?: Date } = {}) =>
    (
      await db.moneyHold.create({
        data: {
          studioUserId: maker,
          period: "2026-11",
          cents: 300,
          says: "plays",
          byId: "staff",
          at: FINAL,
          parts: { create: { userId: maker, cents: 300 } },
          ...more,
        },
      })
    ).id;
  const [one, early] = [await hold(), await hold({ period: "2026-12", at: new Date(SOON) })],
    line = "held:" + one;
  const held = async () =>
    (await asRequest(db, () => moneyPage(maker, { on: true, open: true }, new TestClock(SOON))))!.pay!.held;
  expect((await held()).map(({ id, says, ask }) => [id, says, ask])).toEqual([
    [one, "plays", { statement: id, mayAsk: true, questions: [] }],
    [early, "plays", undefined],
  ]);
  // The note of whoever held it is in the record, for staff alone.
  await db.$transaction(tx =>
    appendRecord(tx, {
      actor: "person",
      actorId: "staff",
      job: "money",
      at: FINAL,
      action: "hold.make",
      room: "money_held",
      subjectKind: "hold",
      subjectId: one,
      why: "Forty accounts from one flat.",
    }),
  );
  expect(JSON.stringify([await held(), await reads(maker)])).not.toContain("Forty accounts");
  // Someone else who shares the month has no part in it, and another month's hold isn't on this statement.
  expect([
    await asks(other, line),
    await asks(maker, "held:" + early),
    await asks(maker, "held:" + "a".repeat(24)),
    await asks(maker, line, "Which plays?"),
    await asks(maker, line, "Still?"),
  ]).toEqual([null, null, null, "sent", "asked"]);
  const asked = [{ line, says: "Which plays?", answer: null, answeredOn: null }];
  expect([(await held())[0]!.ask!.questions, (await reads(maker)).questions, (await reads(other)).questions]).toEqual([
    asked,
    asked,
    [],
  ]);
  expect((await waiting("staff"))[0]).toMatchObject({ line, held: { says: "plays", cents: 300 } });
  // Once somebody has looked, what they asked and were told is still on the statement.
  await answers("The ones on November 3.");
  await db.moneyHold.update({ where: { id: one }, data: { state: "paid", endedAt: FINAL } });
  expect([(await held()).map(({ id }) => id), await asks(maker, line, "And now?")]).toEqual([[early], null]);
  expect((await reads(maker)).questions).toEqual([
    { line, says: "Which plays?", answer: "The ones on November 3.", answeredOn: "2026-12-12" },
  ]);
});

it("answers the page's press, and changes nothing for one that isn't right", async () => {
  const origin = "http://localhost:5173",
    url = new URL("/api/money/questions", origin),
    now = await aStatement(db, { maker, period: "1911-01" });
  const press = async (userId: string | null, body: object, { from = origin, production = false } = {}) => {
    const request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    });
    const response = await asRequest(db, async () =>
      POST({
        request,
        url,
        locals: { viewer: userId && { userId }, held: null, root: { auth: { production } } },
      } as never),
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    return [response.status, response.ok ? await response.json() : null];
  };
  const body = { statement: now, line: "fans", says: " Why so few? " };
  expect(await press(maker, body, { from: "https://other.test" })).toEqual([403, null]);
  expect(await press(maker, body, { production: true })).toEqual([404, null]);
  expect(await press(null, body)).toEqual([401, null]);
  expect(await press(other, body)).toEqual([404, null]);
  for (const wrong of [
    { ...body, says: " " },
    { ...body, says: "a".repeat(501) },
    { ...body, line: 1 },
    { ...body, more: true },
    { line: "fans", says: "Why?" },
  ])
    expect(await press(maker, wrong)).toEqual([400, null]);
  expect(await press(maker, { ...body, statement: "no" })).toEqual([404, null]);
  expect(await db.statementQuestion.count()).toBe(0);
  expect(await press(maker, body)).toEqual([200, { outcome: "sent" }]);
  expect(
    await db.statementQuestion.findMany({ select: { statementId: true, lineKey: true, userId: true, says: true } }),
  ).toEqual([{ statementId: now, lineKey: "fans", userId: maker, says: "Why so few?" }]);
});
