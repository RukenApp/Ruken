import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { runMoneyDay } from "../../../src/features/money/daily.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { addFix, FIX_ASK, FixRefused, ODD_MONEY, type Fix } from "../../../src/features/money/store/fixes.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await books.clear();
});

const NOW = new Date("2027-04-12T09:17:00Z"),
  MARCH = toMonth("2027-03");
const fix = (askId: string, what: Fix) => asRequest(db, () => inLedger(tx => addFix(tx, askId, what, NOW)));
const forMaker = (makerUserId: string, cents: number, about = MARCH): Fix => ({
  makerUserId,
  cents,
  about,
  says: "Two sales were missing.",
});
/** A maker with one sale in March, which is closed. They are owed 319 for it. */
async function maker() {
  const id = await books.person();
  await books.sale(await books.game(id), id, "2027-03-06T12:00:00Z");
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), NOW)));
  await books.close("2027-03");
  return id;
}

it("puts a maker's month right either way, on the statement of the open one", async () => {
  const id = await maker();
  for (const [ask, cents] of [
    ["more", 500],
    ["less", -120],
  ] as const) {
    // The same yes twice is one fix.
    for (let i = 0; i < 2; i++) await fix(ask, forMaker(id, cents));
    expect(await books.accounts("fix:" + ask)).toEqual({ "platform:costs": cents, "studios:2027-04": -cents });
    expect(await db.studioLine.findMany({ where: { refId: ask } })).toMatchObject([
      {
        makerUserId: id,
        kind: "fix",
        period: "2027-04",
        aboutPeriod: "2027-03",
        cents,
        says: "Two sales were missing.",
      },
    ]);
  }
  expect(await db.journalEntry.findUnique({ where: { idempotencyKey: "fix:more" } })).toMatchObject({
    kind: "correction",
    period: "2027-04",
  });
});

it("puts the books right either way, for nobody, and moves nothing for 0", async () => {
  await maker();
  for (const [ask, cents] of [
    ["found", 25],
    ["missing", -25],
  ] as const) {
    await fix(ask, { cents });
    expect(await books.accounts("fix:" + ask)).toEqual({ "coinflow:held": cents, "platform:costs": -cents });
  }
  await fix("settles", { cents: 0 });
  expect(await books.entries()).not.toHaveProperty("fix:settles");
  expect(await db.studioLine.count()).toBe(0);
});

it("is refused when it can't be right, and keeps nothing", async () => {
  const refused = async (what: Fix) => {
    const error = await fix("no", what).catch(error => error);
    return error instanceof FixRefused ? error.problem : error;
  };
  // An entry before the first payment would look like V1's books, and stop the daily job.
  expect(await refused({ cents: 25 })).toBe("early");
  const [here, leaving, gone] = [await maker(), await maker(), await maker()];
  // Leaving makers can be given more, and can give back what they are owed.
  await db.moneyLeaving.create({ data: { userId: leaving, lastDay: new Date("2027-04-11"), at: NOW } });
  await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
  expect([
    await refused(forMaker(here, 0)),
    await refused(forMaker(here, 5, toMonth("2027-05"))),
    await refused(forMaker(gone, 5)),
    await refused(forMaker(leaving, -320)),
  ]).toEqual(["nothing", "month", "gone", "owed"]);
  expect(await db.studioLine.count()).toBe(0);
  expect(await books.entries()).not.toHaveProperty("fix:no");
  // The same yes twice is one fix, though the first took all they were owed.
  for (let i = 0; i < 2; i++) await fix("yes", forMaker(leaving, -319));
  await fix("also", forMaker(here, -320));
  expect(await db.studioLine.count()).toBe(2);
});

it("settles a dispute as it was, so one whose sale comes in late is shown again and not posted", async () => {
  const id = await books.person(),
    game = await books.game(id),
    log = spyOn(console, "error").mockImplementation(() => {});
  const theirs = {
    id: "dp-late",
    paymentId: "pay-late",
    cents: 499,
    feeCents: 0,
    reason: "fraudulent",
    openedAt: new Date("2027-03-20T12:00:00Z"),
    respondBy: new Date("2027-04-20T12:00:00Z"),
    state: "open",
  } as const;
  const odd = async () =>
    (await asRequest(db, () => postDisputes(moneyDay({ ...takingsSaying(), disputes: async () => [theirs] }, NOW))))
      .odd;
  const settled = async (why: string) =>
    db.staffAsk.create({
      data: {
        kind: FIX_ASK,
        subjectKind: ODD_MONEY,
        subjectId: theirs.id,
        why: "Settled.",
        askedById: id,
        askedAt: NOW,
        answer: "yes",
        answeredById: await books.person(),
        answeredAt: new Date(NOW.getTime() + ++at),
        payload: {
          cents: 0,
          settles: { what: "dispute", why, cents: 499, number: theirs.id, paymentId: theirs.paymentId, state: "open" },
        },
      },
    });
  let at = 0;
  try {
    expect(await odd()).toEqual([{ id: theirs.id, why: "payment" }]);
    await settled("payment");
    expect(await odd()).toEqual([]);
    await books.sale(game, id, "2027-03-06T12:00:00Z", "late");
    // It waits with its sale, and then it would fit.
    expect(await odd()).toEqual([]);
    await asRequest(db, () => postPayments(moneyDay(takingsSaying(), NOW)));
    const before = await books.accounts();
    expect(await odd()).toEqual([{ id: theirs.id, why: "settled" }]);
    await settled("settled");
    expect(await odd()).toEqual([]);
    expect([await books.accounts(), await db.moneyDispute.count()]).toEqual([before, 0]);
  } finally {
    log.mockRestore();
    await db.staffAsk.deleteMany({ where: { subjectId: theirs.id } });
  }
});

it("settles what doesn't fit with its yes, so the daily job stops failing for it", async () => {
  const id = await books.person(),
    sale = await books.sale(await books.game(id), id, "2027-03-06T12:00:00Z");
  // The sale is in the books first, whatever order the job takes the two in.
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), NOW)));
  const twice = await books.charge("2027-03-07T12:00:00Z", { paymentId: "pay-" + sale }),
    log = spyOn(console, "error").mockImplementation(() => {});
  const day = async () =>
    (await asRequest(db, () =>
      runMoneyDay({ auth: { production: false } } as never, new TestClock(NOW.toISOString()), takingsSaying()),
    )) as { failed: string[] };
  try {
    expect((await day()).failed).toEqual(["payments"]);
    // An ask that waits, one that got a no, and a yes to something else settle nothing.
    const ask = { kind: FIX_ASK, subjectKind: ODD_MONEY, why: "One payment came as two.", askedById: id, askedAt: NOW },
      answered = { answeredById: await books.person(), answeredAt: NOW };
    await db.staffAsk.create({ data: { ...ask, ...answered, subjectId: twice, answer: "no" } });
    await db.staffAsk.create({ data: { ...ask, ...answered, subjectId: sale, answer: "yes" } });
    const { id: askId } = await db.staffAsk.create({ data: { ...ask, subjectId: twice } });
    expect((await day()).failed).toEqual(["payments"]);
    await db.staffAsk.update({ where: { id: askId }, data: { ...answered, answer: "yes" } });
    expect(await day()).toMatchObject({ did: { payments: { odd: [] } }, failed: [] });
  } finally {
    log.mockRestore();
  }
});
