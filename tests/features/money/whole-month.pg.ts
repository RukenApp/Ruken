import { afterAll, beforeAll, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { checkMonth, runMoneyDay } from "../../../src/features/money/daily.ts";
import { payHour } from "../../../src/features/money/payday.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { approvePayday, buildPayday } from "../../../src/features/money/store/payday.ts";
import { makeFinal } from "../../../src/features/money/store/statements.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The spec's own month (section 2.4), from what was paid and played to the pay that is sent, by the jobs and with the fakes a preview has. Every number is from the spec's tables,
// but for the 25 cents the fake takes for a payout. final.pg.ts has each line of its statements.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const root = { auth: { production: false } } as Parameters<typeof runMoneyDay>[0],
  MARCH = toMonth("2027-03"),
  HOUR = 3600;
const at = (now: string) => new TestClock(now);

/** An adult with a bank, a passed check and a form that is done, so only the amount can keep them from being paid. */
async function payee() {
  const userId = await books.person();
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01") } });
  await db.payoutPerson.create({ data: { userId, check: "passed", tax: "done" } });
  await db.payoutWay.create({
    data: {
      userId,
      kind: "bank",
      token: "fake-bank:" + userId,
      last4: "4417",
      addedAt: new Date("2027-03-20T12:00:00Z"),
    },
  });
  return userId;
}
/** What every account holds. Together they are nothing, whatever has happened. */
async function accounts() {
  const all = await books.accounts();
  expect(Object.values(all).reduce((sum, cents) => sum + cents, 0)).toBe(0);
  return all;
}

it("takes the month of section 2.4 from its rows to one person's pay, to the cent, and adds up at each step", async () => {
  const [fern, friend, other] = [await payee(), await payee(), await payee()],
    [moss, bog, hop] = [await books.game(fern), await books.game(fern), await books.game(other)];
  const played = [
      [6, 2, 0],
      [20, 10, 0],
      [12, 0, 4],
      [12, 0, 0],
      [0, 18, 0],
      [0, 0, 2],
      [0, 0, 3],
      [0, 0, 5],
      [0, 0, 9],
      [0, 0, 0],
    ] as const,
    paid = "2027-03-05T18:00:00Z";
  for (const [n, hours] of played.entries()) {
    const userId = await books.person();
    await books.charge(paid, { userId });
    if (!n) await books.brought(userId, fern, paid);
    // At most three hours of a day count for a game.
    for (const [game, all] of [moss, bog, hop].map((id, which) => [id, hours[which]!] as const))
      for (let day = 6, left: number = all; left > 0; day++, left -= 3)
        await books.played(userId, game, `2027-03-${String(day).padStart(2, "0")}`, Math.min(left, 3) * HOUR);
  }
  for (let n = 0; n < 2; n++) await books.sale(moss, fern, "2027-03-06T18:00:00Z");
  const agreedAt = new Date("2027-02-10T18:00:00Z"),
    ask = await db.shareAsk.create({
      data: { studioUserId: fern, state: "agreed", askedAt: agreedAt, endedAt: agreedAt },
    });
  await db.splitVersion.create({
    data: {
      studioUserId: fern,
      fromPeriod: MARCH,
      askId: ask.id,
      at: agreedAt,
      shares: {
        create: [
          { userId: fern, percent: 85 },
          { userId: friend, percent: 15 },
        ],
      },
    },
  });
  await books.addedUp([MARCH]);

  // The job posts it all and closes the month.
  expect(await asRequest(db, () => runMoneyDay(root, at("2027-04-08T09:17:00Z")))).toMatchObject({ failed: [] });
  expect(await db.ledgerPeriod.findUnique({ where: { period: MARCH } })).toMatchObject({ state: "closed" });
  expect(await accounts()).toMatchObject({
    "coinflow:held": 10_310,
    "platform:revenue:extras": -272,
    "platform:revenue:premium": -4700,
  });

  // Someone checks it, and it goes final.
  const tenth = "2027-04-10T18:00:00Z",
    owed = { [`maker:${fern}:payable`]: -2750, [`maker:${friend}:payable`]: -485, [`maker:${other}:payable`]: -2103 },
    ruken = { "platform:revenue:extras": -272, "platform:revenue:premium": -4700 };
  expect(await asRequest(db, () => checkMonth(root, MARCH, "asker", { clock: at(tenth) }))).toMatchObject({
    agrees: true,
    oursCents: 10_310,
    theirsCents: 10_310,
  });
  expect(await asRequest(db, () => inLedger(tx => makeFinal(tx, MARCH, new Date(tenth))))).toEqual({
    studios: 2,
    cents: 5338,
  });
  expect(await accounts()).toEqual({ "coinflow:held": 10_310, ...owed, ...ruken });

  // Payday has one person on it. The other two are owed less than $25, which waits.
  const eleventh = new Date("2027-04-11T16:00:00Z"),
    list = await asRequest(db, () =>
      inLedger(async tx => {
        const built = await buildPayday(
          tx,
          "ask",
          "asker",
          { readyCents: 10_310, heardAt: eleventh },
          new TestClock(eleventh.toISOString()),
        );
        await tx.staffAsk.create({
          data: {
            id: "ask",
            kind: "money_payday",
            why: "March is final.",
            askedById: "asker",
            askedAt: eleventh,
            answer: "yes",
            answeredById: "second",
            answeredAt: eleventh,
          },
        });
        await approvePayday(
          tx,
          "ask",
          built,
          { userId: "second", alone: false },
          new TestClock(eleventh.toISOString()),
        );
        return built;
      }),
    );
  expect(list).toMatchObject({ startsOn: "2027-04-15", count: 1, totalCents: 2750n });
  expect(Object.fromEntries(list.people.map(({ userId, state }) => [userId, state]))).toEqual({
    [fern]: "ready",
    [friend]: "small",
    [other]: "small",
  });
  expect(await accounts()).toEqual({ "coinflow:held": 10_310, ...owed, ...ruken });

  // The hours of the 15th send it once, and the next day's says that it got there.
  for (const hour of ["2027-04-15T16:00:00Z", "2027-04-15T17:00:00Z", "2027-04-16T17:00:00Z"]) {
    expect(await asRequest(db, () => payHour(root, at(hour)))).toMatchObject({ failed: [] });
    await accounts();
  }
  expect(await db.payout.findMany()).toMatchObject([{ userId: fern, cents: 2750, sentCents: 2750, state: "paid" }]);
  expect(await db.payoutCall.count({ where: { what: "send", answer: "asking" } })).toBe(1);
  expect(await accounts()).toEqual({
    "coinflow:held": 10_310 - 2750 - 25,
    "platform:costs": 25,
    [`maker:${friend}:payable`]: -485,
    [`maker:${other}:payable`]: -2103,
    ...ruken,
  });
}, 60_000);
