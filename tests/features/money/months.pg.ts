import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { readTakings } from "../../../src/features/money/answers.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { sharePool } from "../../../src/features/money/month.ts";
import type { Takings } from "../../../src/features/money/ports.ts";
import { postPayments, postRefunds, releaseLater } from "../../../src/features/money/store/incoming.ts";
import { inLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { closeMonths, poolOf } from "../../../src/features/money/store/months.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every expected number was worked out apart from the code. With the fake's fee, $9.99 is 470 for the pool and 470 for Ruken, and
// $99.90 is 4,835 for each.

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

const run = (step: typeof closeMonths, now: string, takings = takingsSaying()) =>
  asRequest(db, () => step(moneyDay(takings, new Date(now))));
const NOW = "2027-04-12T09:17:00Z",
  HOUR = 3600;
const did = (counted: object) => ({ posted: 0, waiting: 0, odd: [], failed: 0, left: 0, ...counted });
const pool = (month: string) => asRequest(db, () => inLedger(tx => poolOf(tx, toMonth(month))));
const states = async () =>
  Object.fromEntries(
    (await db.ledgerPeriod.findMany({ orderBy: { period: "asc" } })).map(({ period, state }) => [period, state]),
  );
/** What a game got, by its id. */
const got = (shares: ReturnType<typeof sharePool>) =>
  Object.fromEntries(shares.games.map(({ gameId, cents }) => [gameId, Number(cents)]));
const byGame = (rows: readonly { gameId: string; seconds: number }[]) =>
  Object.fromEntries(rows.map(({ gameId, seconds }) => [gameId, seconds]));
/** Someone new who pays at noon in Chicago on that day, and their payment's id. */
async function member(day: string, more: { until?: string; cents?: number } = {}) {
  const userId = await books.person(),
    id = await books.charge(`${day}T18:00:00Z`, { userId, ...more });
  return { userId, id };
}
const moneyIn = (chargeId: string) => db.moneyIn.findUniqueOrThrow({ where: { paymentId: "pay-" + chargeId } });
/** A payment of $9.99 that turns, with what the pool and a maker who brought the member give up or get back. */
async function turns(chargeId: string, turn: number, period: string, { pool = 470, fan = 0 } = {}) {
  const { id: moneyInId } = await moneyIn(chargeId);
  await db.moneyBack.create({
    data: {
      moneyInId,
      turn,
      kind: turn % 2 ? "dispute" : "reversed",
      refId: "d",
      period,
      cents: 999,
      taxCents: 0,
      makersCents: pool,
      fanCents: fan,
      rukenCents: 470,
      lostCents: 529 - pool - fan,
      at: new Date(NOW),
    },
  });
}

describe("closing a month", () => {
  it("closes on the 8th in Chicago, once, also when two jobs run at once, and what is found later counts in the next", async () => {
    await member("2027-03-05");
    await run(postPayments, NOW);
    await books.addedUp(["2027-03"]);
    expect(await run(closeMonths, "2027-04-08T04:59:59Z")).toEqual(did({}));
    const now = "2027-04-08T05:00:00Z",
      both = await Promise.all([run(closeMonths, now), run(closeMonths, now)]);
    expect(both.reduce((all, { posted }) => all + posted, 0)).toBe(1);
    expect(await db.ledgerPeriod.findMany()).toMatchObject([
      { period: "2027-03", state: "closed", closedAt: new Date(now) },
    ]);
    const late = await member("2027-03-31");
    await run(postPayments, NOW);
    expect(await books.entries()).toMatchObject({ ["membership:" + late.id]: "2027-04" });
  });

  it("closes in order, none with a day missing, and also one nothing was posted into", async () => {
    await member("2027-03-05");
    await run(postPayments, NOW);
    await books.addedUp(["2027-03", "2027-04"], ["2027-03-17"]);
    const now = "2027-05-08T09:17:00Z";
    expect(await run(closeMonths, now)).toEqual(did({ waiting: 1 }));
    expect(await states()).toEqual({ "2027-03": "open" });
    await db.playDayRun.create({ data: { day: new Date("2027-03-17"), rolledAt: new Date(now) } });
    expect(await run(closeMonths, now)).toEqual(did({ posted: 2 }));
    expect(await states()).toEqual({ "2027-03": "closed", "2027-04": "closed" });
  });

  /** A provider that doesn't know one payment's fee yet and fails for some others, read as the job reads a real one. */
  const says = (unsure: string, ...silent: string[]): Takings => {
    const known = takingsSaying({ ["pay-" + unsure]: { wait: true } });
    return readTakings({
      ...known,
      costs: paid =>
        silent.some(id => paid.id === "pay-" + id) ? Promise.reject(new Error("down")) : known.costs(paid),
    });
  };
  /** Payments and then closing, as one run of the job has them. */
  async function job(now: string, takings: Takings, time = true) {
    const day = moneyDay(takings, new Date(now));
    await asRequest(db, () => postPayments({ ...day, hasTime: () => time }));
    return asRequest(db, () => closeMonths(day));
  }

  it("waits until the 10th for a payment the run left or got no answer for, and not for one whose fee isn't known", async () => {
    await member("2027-03-05");
    const unsure = (await member("2027-03-06")).id,
      silent = (await member("2027-03-31")).id,
      next = (await member("2027-04-01")).id;
    await books.addedUp(["2027-03"]);
    expect(await job("2027-04-08T09:17:00Z", says(unsure, silent, next))).toEqual(did({ waiting: 1 }));
    // Out of time before the first payment, and still the 9th in Chicago.
    expect(await job("2027-04-10T04:59:59Z", says(unsure), false)).toEqual(did({ waiting: 1 }));
    expect(await states()).toEqual({ "2027-03": "open" });
    expect(await job("2027-04-10T05:00:00Z", says(unsure, silent, next))).toEqual(
      did({ posted: 1, odd: [{ id: silent, why: "missed" }] }),
    );
    await run(postPayments, NOW);
    expect(await books.entries()).toMatchObject({
      ["membership:" + silent]: "2027-04",
      ["membership:" + unsure]: "2027-04",
    });

    await books.clear();
    await member("2027-03-05");
    const alone = (await member("2027-03-06")).id;
    await books.addedUp(["2027-03"]);
    expect(await job("2027-04-08T09:17:00Z", says(alone))).toEqual(did({ posted: 1 }));
  });

  it("names a payment of an earlier month that never gets an answer each time, and isn't held up by it", async () => {
    await member("2027-03-05");
    const silent = (await member("2027-03-06")).id,
      missed = did({ posted: 1, odd: [{ id: silent, why: "missed" }] });
    await books.addedUp(["2027-03", "2027-04"]);
    expect(await job("2027-04-08T09:17:00Z", says("", silent))).toEqual(did({ waiting: 1 }));
    expect(await job("2027-04-10T09:17:00Z", says("", silent))).toEqual(missed);
    expect(await job("2027-05-08T09:17:00Z", says("", silent))).toEqual(missed);
    expect(await states()).toEqual({ "2027-03": "closed", "2027-04": "closed" });
  });

  it("asks about the payments of a month that is due first, until its 10th, and only then", async () => {
    // By its hash, one of April is before both of March on each of these days.
    const first = async (now: string) => {
      await books.clear();
      await member("2027-03-05");
      await run(postPayments, "2027-04-01T09:17:00Z");
      for (const [id, day] of [
        ["mar2", "2027-03-06"],
        ["mar3", "2027-03-07"],
        ["apr2", "2027-04-01"],
        ["apr3", "2027-04-02"],
      ] as const)
        await books.charge(`${day}T18:00:00Z`, { id });
      const asked: string[] = [],
        known = takingsSaying(),
        takings: Takings = {
          ...known,
          costs: paid => {
            asked.push(paid.id);
            return known.costs(paid);
          },
        };
      await asRequest(db, () => postPayments({ ...moneyDay(takings, new Date(now)), hasTime: () => asked.length < 2 }));
      return asked;
    };
    expect(await first("2027-04-07T09:17:00Z")).toEqual(["pay-apr2", "pay-apr3"]);
    expect(await first("2027-04-08T09:17:00Z")).toEqual(["pay-mar3", "pay-mar2"]);
    expect(await first("2027-04-10T04:59:59Z")).toEqual(["pay-mar2", "pay-mar3"]);
    expect(await first("2027-04-10T05:00:00Z")).toEqual(["pay-apr2", "pay-apr3"]);
  });

  it("says when there was no time to close a month that is due", async () => {
    await member("2027-03-05");
    await run(postPayments, NOW);
    await books.addedUp(["2027-03"]);
    const late = (now: string) =>
      asRequest(db, () => closeMonths({ ...moneyDay(takingsSaying(), new Date(now)), hasTime: () => false }));
    expect([await late("2027-04-07T09:17:00Z"), await late("2027-04-08T09:17:00Z")]).toEqual([
      did({}),
      did({ left: 1 }),
    ]);
    expect(await states()).toEqual({ "2027-03": "open" });
  });

  it("closes no month that holds an entry this feature didn't write, and says which", async () => {
    for (const more of [{ idempotencyKey: "paid:in_1" }, { idempotencyKey: "refund:re_1", stripeInvoiceId: "in_1" }]) {
      await books.clear();
      await member("2027-03-05");
      await run(postPayments, NOW);
      await books.addedUp(["2027-03"]);
      await books.stranger("2027-03", more);
      expect(await run(closeMonths, NOW)).toEqual(did({ odd: [{ id: "2027-03", why: "stranger" }] }));
      expect(await states()).toEqual({ "2027-03": "open" });
    }
  });
});

describe("a payment for longer than 31 days", () => {
  const YEAR = { until: "2028-03-05T18:00:00Z", cents: 9990 };

  it("is split the day after its last day, once, into that day's month", async () => {
    const { id } = await member("2027-03-05", YEAR);
    await run(postPayments, NOW);
    for (const early of ["2028-03-05T09:17:00Z", "2028-03-06T05:59:59Z"])
      expect(await run(releaseLater, early)).toEqual(did({}));
    const both = await Promise.all([
      run(releaseLater, "2028-03-06T06:00:00Z"),
      run(releaseLater, "2028-03-06T06:00:00Z"),
    ]);
    expect(both.reduce((all, { posted }) => all + posted, 0)).toBe(1);
    expect(await books.accounts("later:" + id)).toEqual({
      "membership:later": 9670,
      "pool:premium:2028-03": -4835,
      "platform:revenue:premium": -4835,
    });
    expect(await run(releaseLater, "2028-03-07T09:17:00Z")).toEqual(did({}));
  });

  it("isn't looked at again when its fee was the whole price", async () => {
    const { id } = await member("2027-03-05", YEAR),
      now = new Date("2028-03-06T09:17:00Z");
    await run(postPayments, NOW, takingsSaying({ ["pay-" + id]: { feeCents: 9990, taxCents: 0 } }));
    // With no time at all, `left` is how many it would look at.
    expect(
      await asRequest(db, () => releaseLater({ ...moneyDay(takingsSaying(), now), hasTime: () => false })),
    ).toEqual(did({}));
  });

  it("waits while a dispute on it is open, or a refund for its fee, and is never split once it is given back", async () => {
    const paid = { open: "", answered: "", won: "", lost: "", reversed: "", refunded: "" };
    for (const name of Object.keys(paid) as (keyof typeof paid)[]) paid[name] = (await member("2027-03-05", YEAR)).id;
    await run(postPayments, NOW);
    const at = new Date("2028-02-01");
    for (const state of ["open", "answered", "won"] as const)
      await db.moneyDispute.create({
        data: {
          providerDisputeId: state,
          moneyInId: (await moneyIn(paid[state])).id,
          cents: 9990,
          feeCents: 1500,
          reason: "fraud",
          respondBy: at,
          openedAt: at,
          state,
        },
      });
    for (const [name, turnsOf] of [
      ["lost", 1],
      ["reversed", 2],
    ] as const)
      for (let turn = 1; turn <= turnsOf; turn++)
        await db.moneyBack.create({
          data: {
            moneyInId: (await moneyIn(paid[name])).id,
            turn,
            kind: turn % 2 ? "dispute" : "reversed",
            refId: name,
            period: "2028-02",
            cents: 9990,
            taxCents: 0,
            makersCents: 4835,
            fanCents: 0,
            rukenCents: 4835,
            lostCents: 320,
            at,
          },
        });
    await books.refund(paid.refunded, "2028-03-04T12:00:00Z");
    expect(await run(releaseLater, "2028-03-06T09:17:00Z")).toEqual(did({ posted: 2 }));
    expect(
      Object.keys(await books.entries())
        .filter(key => key.startsWith("later:"))
        .sort(),
    ).toEqual([`later:${paid.won}`, `later:${paid.reversed}`].sort());
    await run(postRefunds, "2028-03-07T09:17:00Z");
    expect(await books.accounts("refund:refund-" + paid.refunded)).toEqual({
      "coinflow:held": -9990,
      "membership:later": 9670,
      "platform:costs": 320,
    });
  });

  it("is not one of 31 days with the clocks going forward in it, by its days or by its hours", async () => {
    // 30 minutes past midnight to the same on 5 April, an hour short of 31 times 24. Then 31 times 24 hours, which end on a 32nd date.
    const userId = await books.person(),
      game = await books.game(await books.person());
    const both = [
      await books.charge("2027-03-05T06:30:00Z", { until: "2027-04-05T05:30:00Z" }),
      await books.charge("2027-03-05T05:30:00Z", { userId, until: "2027-04-05T05:30:00Z" }),
    ];
    await run(postPayments, NOW);
    for (const id of both) expect(await moneyIn(id)).toMatchObject({ period: "2027-03", laterUntil: null });
    await books.played(userId, game, "2027-03-31", HOUR);
    expect((await pool("2027-03")).play).toEqual([{ userId, gameId: game, seconds: HOUR }]);
  });

  it("is shared by the member's hours on all its days, which count nowhere else", async () => {
    const { userId, id } = await member("2027-03-05", YEAR),
      maker = await books.person(),
      [hop, moss] = [await books.game(maker), await books.game(maker)];
    // The day before and the day after don't count. Its first day and its last one do.
    for (const day of ["2027-03-04", "2028-03-06"]) await books.played(userId, moss, day, 3 * HOUR);
    for (const day of ["2027-03-05", "2027-07-01", "2028-01-31", "2028-03-05"])
      await books.played(userId, hop, day, HOUR);
    await books.played(userId, moss, "2027-07-01", HOUR);
    await run(postPayments, NOW);
    for (const month of ["2027-03", "2027-07"])
      expect(await pool(month)).toMatchObject({ poolCents: 0n, payments: [], play: [] });
    await run(releaseLater, "2028-03-06T09:17:00Z");
    const march = await pool("2028-03");
    expect(march).toMatchObject({
      poolCents: 4835n,
      payments: [{ id: (await moneyIn(id)).id, userId, cents: 4835n, broughtBy: null }],
      play: [],
    });
    expect(byGame(march.payments[0]!.longPlay!)).toEqual({ [hop]: 4 * HOUR, [moss]: HOUR });
    expect(got(sharePool(march))).toEqual({ [hop]: 3868, [moss]: 967 });
  });

  it("moves nobody's cent when it is refunded in its twelfth month after a year of heavy play", async () => {
    const heavy = await member("2027-03-05", YEAR),
      other = await member("2028-02-02"),
      maker = await books.person();
    const [hop, moss] = [await books.game(maker), await books.game(maker)];
    for (const month of ["2027-06", "2028-01", "2028-02"])
      for (const day of ["10", "11", "12"]) await books.played(heavy.userId, hop, `${month}-${day}`, 3 * HOUR);
    await books.played(other.userId, moss, "2028-02-10", HOUR);
    await run(postPayments, NOW);
    const before = await pool("2028-02"),
      held = await books.accounts();
    expect(got(sharePool(before))).toEqual({ [moss]: 470 });
    await books.refund(heavy.id, "2028-02-20T12:00:00Z");
    await run(postRefunds, "2028-02-21T09:17:00Z");
    expect(await pool("2028-02")).toEqual(before);
    expect(await books.accounts()).toMatchObject({
      "pool:premium:2028-02": held["pool:premium:2028-02"],
      "platform:revenue:premium": held["platform:revenue:premium"],
    });
    expect(await run(releaseLater, "2028-03-06T09:17:00Z")).toEqual(did({}));
  });
});

describe("what a month's pool is shared by", () => {
  /** That many hours of one game, 3 a day at most, from 6 March on. */
  async function hours(userId: string, gameId: string, all: number) {
    for (let day = 6, left = all; left > 0; day++, left -= 3)
      await books.played(userId, gameId, `2027-03-${String(day).padStart(2, "0")}`, Math.min(left, 3) * HOUR);
  }

  /** What going final writes down of March's pool, with each game's maker as they are then. */
  async function wentFinal({ fans, games }: ReturnType<typeof sharePool>, poolCents: bigint) {
    const period = "2027-03",
      at = new Date(NOW),
      makerOf = new Map((await db.game.findMany()).map(({ id, makerUserId }) => [id, makerUserId]));
    for (const { paymentId, makerUserId, cents } of fans)
      await db.studioLine.create({
        data: { makerUserId, period, kind: "fan", refId: paymentId, cents: Number(cents), at },
      });
    await db.poolRun.create({
      data: {
        period,
        poolCents,
        carryCents: 0n,
        members: 2,
        inputsHash: "h",
        sharedAt: at,
        shares: {
          create: games.map(({ gameId, seconds, weight, cents }) => ({
            kind: "play" as const,
            makerUserId: makerOf.get(gameId)!,
            gameId,
            weight,
            amountCents: cents,
            seconds,
          })),
        },
      },
    });
    await asRequest(db, () =>
      inLedger(tx =>
        postEntry(tx, {
          key: "pool:2027-03",
          period: toMonth(period),
          kind: "pool_share",
          lines: [
            ["pool:premium:2027-03", poolCents],
            ["studios:2027-03", -poolCents],
          ],
        }),
      ),
    );
  }

  it("gives the month of section 2.4 to the cent, from its rows, whatever a free member played", async () => {
    const fern = await books.person(),
      other = await books.person(),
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
      members: string[] = [];
    for (const [inMoss, inBog, inHop] of played) {
      const { userId } = await member("2027-03-05");
      members.push(userId);
      for (const [id, all] of [
        [moss, inMoss],
        [bog, inBog],
        [hop, inHop],
      ] as const)
        await hours(userId, id, all);
    }
    await books.brought(members[0]!, fern, "2027-03-05T18:00:00Z");
    await hours(await books.person(), hop, 60);
    await run(postPayments, NOW);
    const march = await pool("2027-03"),
      shares = sharePool(march);
    expect(march).toMatchObject({ poolCents: 4700n, carriedCents: 0n, cameBackCents: 0n });
    expect(got(shares)).toEqual({ [moss]: 1540, [bog]: 822, [hop]: 2103 });
    expect(shares.fans).toMatchObject([{ userId: members[0], makerUserId: fern, cents: 235n, rules: 1 }]);
    expect(shares.carryCents).toBe(0n);
  });

  it("takes no fan's part for someone V1 had already, also when V1 kept who brought them", async () => {
    const maker = await books.person(),
      [old, now] = [await member("2027-03-05"), await member("2027-03-05")],
      at = new Date("2026-03-05T18:00:00Z");
    await db.membershipStart.create({
      data: {
        checkoutIntentId: "v1",
        userId: old.userId,
        provider: "stripe",
        stripeSubscriptionId: "sub_v1",
        plan: "monthly",
        startedAt: at,
        broughtByUserId: maker,
        arrivalPath: "/join",
        arrivedAt: at,
      },
    });
    await books.brought(old.userId, maker, "2027-03-05T18:00:00Z");
    await books.brought(now.userId, maker, "2027-03-05T18:00:00Z");
    await run(postPayments, NOW);
    expect(
      Object.fromEntries((await pool("2027-03")).payments.map(({ userId, broughtBy }) => [userId, broughtBy])),
    ).toEqual({ [old.userId]: null, [now.userId]: maker });
  });

  it("leaves out a payment given back in its month, and keeps one given back after it, with no fan's part", async () => {
    const [soon, late, kept] = [await member("2027-03-05"), await member("2027-03-05"), await member("2027-03-05")];
    const maker = await books.person(),
      game = await books.game(maker),
      dayOf = { [soon.userId]: "2027-03-06", [late.userId]: "2027-03-07", [kept.userId]: "2027-03-08" };
    for (const [userId, day] of Object.entries(dayOf)) {
      await books.brought(userId, maker, "2027-03-05T18:00:00Z");
      await books.played(userId, game, day, HOUR);
    }
    await run(postPayments, NOW);
    await books.refund(soon.id, "2027-03-20T12:00:00Z");
    await run(postRefunds, "2027-03-21T09:17:00Z");
    await books.addedUp(["2027-03"]);
    await run(closeMonths, "2027-04-08T09:17:00Z");
    const closed = await pool("2027-03");
    expect(closed.payments.map(({ userId, broughtBy }) => [userId, broughtBy]).sort()).toEqual(
      [
        [late.userId, maker],
        [kept.userId, maker],
      ].sort(),
    );
    // On the 9th, between closing and final.
    await books.refund(late.id, "2027-04-09T12:00:00Z");
    await run(postRefunds, "2027-04-10T09:17:00Z");
    const march = await pool("2027-03"),
      shares = sharePool(march);
    expect(march).toEqual({
      ...closed,
      payments: closed.payments.map(paid => (paid.userId === late.userId ? { ...paid, broughtBy: null } : paid)),
    });
    expect(march.play.map(({ userId }) => userId).sort()).toEqual([late.userId, kept.userId].sort());
    expect([shares.fans.map(({ userId, cents }) => [userId, cents]), got(shares)]).toEqual([
      [[kept.userId, 235n]],
      { [game]: 705 },
    ]);
    // April gives back all of the pool's 470, so nobody is short of a fan's part.
    expect(await pool("2027-04")).toMatchObject({ poolCents: -470n, payments: [], cameBackCents: 0n });
  });

  it("counts for a maker who leaves until their last day, and nothing for one who left before or for Ruken's own games", async () => {
    const leaving = await books.person(),
      gone = await books.person(),
      ruken = await books.person("ruken-custodian");
    const [theirs, before, own] = [await books.game(leaving), await books.game(gone), await books.game(ruken)];
    await db.moneyLeaving.createMany({
      data: [
        { userId: leaving, lastDay: new Date("2027-03-10"), at: new Date(NOW) },
        { userId: gone, lastDay: new Date("2027-02-28"), at: new Date(NOW) },
      ],
    });
    const [first, last] = [await member("2027-03-10"), await member("2027-03-11")];
    for (const { userId } of [first, last]) await books.brought(userId, leaving, "2027-03-01T18:00:00Z");
    for (const day of ["2027-03-10", "2027-03-11"])
      for (const id of [theirs, before, own]) await books.played(first.userId, id, day, HOUR);
    await run(postPayments, NOW);
    const march = await pool("2027-03");
    expect([theirs, before, own].map(id => march.leftOut.has(id))).toEqual([false, true, true]);
    expect(Object.fromEntries(march.payments.map(({ userId, broughtBy }) => [userId, broughtBy]))).toEqual({
      [first.userId]: leaving,
      [last.userId]: null,
    });
    expect(byGame(march.play)).toEqual({ [theirs]: HOUR, [own]: 2 * HOUR });
    expect(got(sharePool(march))).toEqual({ [theirs]: 705 });
  });

  it("counts what came back: a loss turned round in a later month, and fake play's money, but none lost and won in one month", async () => {
    const [back, same] = [await member("2027-03-05"), await member("2027-03-05")];
    await run(postPayments, NOW);
    await books.close("2027-03");
    await asRequest(db, () =>
      inLedger(async tx => {
        for (const period of ["2027-04", "2027-05"]) await tx.ledgerPeriod.create({ data: { period } });
        await tx.poolRun.create({
          data: {
            period: "2027-04",
            poolCents: 7n,
            carryCents: 7n,
            members: 0,
            inputsHash: "h",
            sharedAt: new Date(NOW),
          },
        });
        await postEntry(tx, {
          key: "hold:h1:fake",
          period: toMonth("2027-05"),
          kind: "correction",
          lines: [
            ["held:h1", 100n],
            ["pool:premium:2027-05", -100n],
          ],
        });
      }),
    );
    await turns(back.id, 1, "2027-04", { pool: 235, fan: 235 });
    for (const turn of [1, 2]) await turns(same.id, turn, "2027-05");
    expect(await pool("2027-05")).toMatchObject({ carriedCents: 7n, cameBackCents: 100n });
    await turns(back.id, 2, "2027-05", { pool: 235, fan: 235 });
    expect(await pool("2027-05")).toMatchObject({ poolCents: 100n, payments: [], play: [], cameBackCents: 335n });
  });

  it("answers for a month that was shared with what it was shared by, whatever happened since", async () => {
    const maker = await books.person(),
      [one, two] = [await books.game(maker), await books.game(await books.person())];
    const [fan, plain] = [await member("2027-03-05"), await member("2027-03-05")];
    await books.brought(fan.userId, maker, "2027-03-05T18:00:00Z");
    await books.played(fan.userId, one, "2027-03-06", HOUR);
    await books.played(plain.userId, two, "2027-03-06", HOUR);
    await run(postPayments, NOW);
    await books.close("2027-03");
    const shares = sharePool(await pool("2027-03"));
    expect([got(shares), shares.fans.length]).toEqual([{ [one]: 235, [two]: 470 }, 1]);
    await wentFinal(shares, 940n);
    // Then the fan's money goes back, their maker leaves, and Ruken holds a game.
    await books.refund(fan.id, "2027-04-10T12:00:00Z");
    await run(postRefunds, NOW);
    await db.moneyLeaving.create({ data: { userId: maker, lastDay: new Date("2027-04-11"), at: new Date(NOW) } });
    await db.game.update({ where: { id: two }, data: { makerUserId: await books.person("ruken-custodian") } });
    expect(sharePool(await pool("2027-03"))).toEqual(shares);
  });

  it("answers the same for a shared month whose maker left in the middle of it, once they are gone and Ruken holds their game", async () => {
    const leaving = await books.person(),
      [theirs, other] = [await books.game(leaving), await books.game(await books.person())],
      { userId } = await member("2027-03-05");
    await db.moneyLeaving.create({ data: { userId: leaving, lastDay: new Date("2027-03-10"), at: new Date(NOW) } });
    // The second hour on their game is after their last day.
    for (const [game, day] of [
      [theirs, "2027-03-10"],
      [theirs, "2027-03-11"],
      [other, "2027-03-11"],
    ] as const)
      await books.played(userId, game, day, HOUR);
    await run(postPayments, NOW);
    await books.close("2027-03");
    const shares = sharePool(await pool("2027-03"));
    expect(got(shares)).toEqual({ [theirs]: 235, [other]: 235 });
    await wentFinal(shares, 470n);
    await db.game.update({ where: { id: theirs }, data: { makerUserId: await books.person("ruken-custodian") } });
    await db.user.update({ where: { id: leaving }, data: { status: "deleted" } });
    expect(sharePool(await pool("2027-03"))).toEqual(shares);
  });
});
