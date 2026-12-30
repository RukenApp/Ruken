import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { runMoneyDay } from "../../../src/features/money/daily.ts";
import { OlderBooks, postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import {
  inLedger,
  LedgerClash,
  postEntries,
  postEntry,
  type LedgerEntry,
} from "../../../src/features/money/store/ledger.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { POST } from "../../../src/routes/jobs/money/+server.ts";
import { asRequest, booksIn, moneyDay, stoppingAt, takingsSaying } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every expected number was worked out apart from the code. With the fake's fee, $9.99 is 59 of fee, 470 for the pool and 470 for
// Ruken, and $4.99 is 44 of fee, 319 for the maker and 136 for Ruken.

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

const NOW = new Date("2027-04-12T09:17:00Z");
type Takings = ReturnType<typeof takingsSaying>;
const payments = (takings: Takings = takingsSaying(), on = db) =>
  asRequest(on, () => postPayments(moneyDay(takings, NOW)));
const refunds = (takings: Takings = takingsSaying(), { now = NOW, on = db } = {}) =>
  asRequest(on, () => postRefunds(moneyDay(takings, now)));
const did = (counted: object) => ({ posted: 0, waiting: 0, odd: [], failed: 0, left: 0, ...counted });

describe("the ledger", () => {
  const entry = (more: Partial<LedgerEntry>): LedgerEntry => ({
    key: "fix:k",
    period: toMonth("2027-03"),
    kind: "correction",
    lines: [
      ["coinflow:held", 5n],
      ["platform:costs", -5n],
    ],
    ...more,
  });
  const post = (more: Partial<LedgerEntry> = {}) => asRequest(db, () => inLedger(tx => postEntry(tx, entry(more))));
  beforeEach(async () => {
    await db.ledgerPeriod.create({ data: { period: "2027-03" } });
  });

  it("posts one key once, with one line for each account, and names the maker of a maker's line", async () => {
    const maker = await books.person(),
      lines: LedgerEntry["lines"] = [
        ["coinflow:held", 7n],
        ["platform:costs", 0n],
        [`maker:${maker}:payable`, -3n],
        ["coinflow:held", -2n],
        [`maker:${maker}:payable`, -2n],
      ];
    expect(await post({ lines })).toBe("posted");
    expect(await post({ lines: lines.toReversed() })).toBe("already");
    const kept = await db.journalLine.findMany({
      select: { account: true, amount: true, makerUserId: true },
      orderBy: { account: "asc" },
    });
    expect(kept).toEqual([
      { account: "coinflow:held", amount: 5n, makerUserId: null },
      { account: `maker:${maker}:payable`, amount: -5n, makerUserId: maker },
    ]);
  });

  it("posts many at once, each with its own lines, and only the new ones", async () => {
    await post();
    const more = [
      entry({}),
      entry({
        key: "fix:two",
        lines: [
          ["coinflow:held", 7n],
          ["platform:costs", -7n],
        ],
      }),
      entry({ key: "fix:none", lines: [] }),
      entry({
        key: "fix:three",
        lines: [
          ["coinflow:held", -2n],
          ["platform:costs", 2n],
        ],
      }),
    ];
    const all = (entries: LedgerEntry[]) => asRequest(db, () => inLedger(tx => postEntries(tx, entries)));
    expect(await all(more)).toBe(2);
    expect([await books.accounts("fix:two"), await books.accounts("fix:three"), await all(more)]).toEqual([
      { "coinflow:held": 7, "platform:costs": -7 },
      { "coinflow:held": -2, "platform:costs": 2 },
      0,
    ]);
    // One that clashes keeps all of them out.
    await expect(all([entry({ key: "fix:four" }), entry({ key: "fix:two" })])).rejects.toBeInstanceOf(LedgerClash);
    expect(Object.keys(await books.entries()).sort()).toEqual(["fix:k", "fix:three", "fix:two"]);
  });

  it("keeps large whole cents, nullable ids and each entry's game aligned in a batch", async () => {
    const maker = await books.person(),
      gameId = await books.game(maker),
      amount = 9_007_199_254_740_993n;
    const first = entry({
      gameId,
      lines: [
        ["coinflow:held", amount],
        [`maker:${maker}:payable`, -amount],
      ],
    });
    const second = entry({
      key: "fix:two",
      lines: [
        ["coinflow:held", -7n],
        ["platform:costs", 7n],
      ],
    });
    const batch = () => asRequest(db, () => inLedger(tx => postEntries(tx, [first, second])));
    expect(await batch()).toBe(2);
    expect(await batch()).toBe(0);
    const rows = await db.journalEntry.findMany({
      orderBy: { idempotencyKey: "asc" },
      include: { lines: { orderBy: { account: "asc" } } },
    });
    expect(rows).toMatchObject([
      {
        gameId,
        lines: [
          { makerUserId: null, amount },
          { makerUserId: maker, amount: -amount },
        ],
      },
      {
        gameId: null,
        lines: [
          { makerUserId: null, amount: -7n },
          { makerUserId: null, amount: 7n },
        ],
      },
    ]);
  });

  it("refuses one key with other lines, and lines that don't add up to zero", async () => {
    await post();
    await expect(
      post({
        lines: [
          ["coinflow:held", 6n],
          ["platform:costs", -6n],
        ],
      }),
    ).rejects.toBeInstanceOf(LedgerClash);
    await expect(
      post({
        key: "fix:other",
        lines: [
          ["coinflow:held", 5n],
          ["platform:costs", -4n],
        ],
      }),
    ).rejects.toThrow("fix:other don't add up to zero");
    expect(await books.accounts()).toEqual({ "coinflow:held": 5, "platform:costs": -5 });
  });

  it("writes no entry for one that moves nothing", async () => {
    await post({
      lines: [
        ["coinflow:held", 5n],
        ["coinflow:held", -5n],
      ],
    });
    expect(await books.entries()).toEqual({});
  });
});

describe("payments", () => {
  it("splits a month's sales and memberships to the cent, once, also when two jobs run at once", async () => {
    const maker = await books.person(),
      game = await books.game(maker);
    for (let n = 0; n < 10; n++) await books.charge("2027-03-05T12:00:00Z");
    const sale = await books.sale(game, maker, "2027-03-06T12:00:00Z");
    // The last second of March in Chicago.
    await books.sale(game, maker, "2027-04-01T04:59:59Z");
    const both = await Promise.all([payments(), payments()]);
    expect(both.map(({ failed, odd }) => [failed, odd])).toEqual([
      [0, []],
      [0, []],
    ]);
    expect(both.reduce((all, { posted }) => all + posted, 0)).toBe(12);
    const month = {
      "coinflow:held": 10_310,
      "studios:2027-03": -638,
      "pool:premium:2027-03": -4700,
      "platform:revenue:extras": -272,
      "platform:revenue:premium": -4700,
    };
    expect(await books.accounts()).toEqual(month);
    expect(await db.moneyIn.findUnique({ where: { paymentId: "pay-" + sale } })).toMatchObject({
      kind: "extra",
      sourceId: sale,
      gameId: game,
      makerUserId: maker,
      period: "2027-03",
      cents: 499,
      taxCents: 0,
      feeCents: 44,
      makersCents: 319,
      rukenCents: 136,
      rules: 1,
      laterUntil: null,
    });
    expect(await payments()).toEqual(did({}));
    expect(await books.accounts()).toEqual(month);
  });

  it("waits for a fee nobody knows yet, then counts it in the earliest month still open", async () => {
    const late = await books.charge("2027-03-31T12:00:00Z"),
      known = await books.charge("2027-03-31T13:00:00Z");
    expect(await payments(takingsSaying({ ["pay-" + late]: { wait: true } }))).toEqual(did({ posted: 1, waiting: 1 }));
    expect(await books.entries()).toEqual({ ["membership:" + known]: "2027-03" });
    await books.close("2027-03", "2027-04");
    // February has no row, and it is closed all the same, as a later month is.
    const older = await books.charge("2027-02-10T12:00:00Z");
    expect(await payments()).toEqual(did({ posted: 2 }));
    expect(await books.entries()).toEqual({
      ["membership:" + known]: "2027-03",
      ["membership:" + late]: "2027-05",
      ["membership:" + older]: "2027-05",
    });
    expect(await db.moneyIn.findUnique({ where: { paymentId: "pay-" + late } })).toMatchObject({
      period: "2027-05",
      rules: 1,
      at: new Date("2027-03-31T12:00:00Z"),
    });
  });

  it("keeps a payment for a year out of every pool", async () => {
    const id = await books.charge("2027-03-05T12:00:00Z", { until: "2028-03-05T12:00:00Z", cents: 9990 });
    await payments();
    expect(await books.accounts()).toEqual({ "coinflow:held": 9670, "membership:later": -9670 });
    expect(await db.moneyIn.findUnique({ where: { paymentId: "pay-" + id } })).toMatchObject({
      makersCents: 4835,
      rukenCents: 4835,
      laterUntil: new Date("2028-03-05"),
    });
  });

  it("takes tax and a fee above the price from Ruken's part, never from a maker's", async () => {
    const maker = await books.person(),
      game = await books.game(maker),
      at = "2027-03-06T12:00:00Z";
    const taxed = await books.charge(at),
      dear = await books.sale(game, maker, at),
      even = await books.sale(game, maker, at);
    const says = takingsSaying({
      ["pay-" + taxed]: { feeCents: 59, taxCents: 80 },
      ["pay-" + dear]: { feeCents: 600, taxCents: 0 },
      ["pay-" + even]: { feeCents: 499, taxCents: 0 },
    });
    expect(await payments(says)).toEqual(did({ posted: 3 }));
    expect(await books.accounts("membership:" + taxed)).toEqual({
      "coinflow:held": 940,
      "tax:owed": -80,
      "pool:premium:2027-03": -430,
      "platform:revenue:premium": -430,
    });
    expect(await books.accounts("extra:" + dear)).toEqual({ "coinflow:held": -101, "platform:revenue:extras": 101 });
    // The fee was the whole price, so no money moved. It is written down all the same, and isn't looked at again.
    expect(await books.entries()).not.toHaveProperty("extra:" + even);
    expect(await payments(says)).toEqual(did({}));
  });

  it("gives Ruken the part of a maker who is gone, and still pays one who asked to leave", async () => {
    const [gone, leaving] = [await books.person(), await books.person()],
      custodian = await books.person("ruken-custodian");
    const sales: string[] = [];
    for (const maker of [gone, custodian, leaving])
      sales.push(await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z"));
    await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
    await db.user.update({ where: { id: leaving }, data: { status: "pending_deletion" } });
    await payments();
    for (const sale of sales.slice(0, 2))
      expect(await books.accounts("extra:" + sale)).toEqual({ "coinflow:held": 455, "platform:revenue:extras": -455 });
    expect(await books.accounts("extra:" + sales[2])).toMatchObject({ "studios:2027-03": -319 });
  });

  it("leaves one payment that came in as two things alone, and posts the rest", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z");
    const twice = await books.charge("2027-03-07T12:00:00Z", { paymentId: "pay-" + sale }),
      after = await books.charge("2027-03-08T12:00:00Z");
    const { odd, ...counted } = await payments(),
      sold = odd[0]?.id === twice;
    expect([odd, counted]).toMatchObject([[{ id: sold ? twice : sale, why: "clash" }], { posted: 2, failed: 0 }]);
    // Whichever of the two came first that day.
    expect(await books.entries()).toEqual({
      [sold ? "extra:" + sale : "membership:" + twice]: "2027-03",
      ["membership:" + after]: "2027-03",
    });
  });

  it("keeps all of a payment or none of it, wherever it stops", async () => {
    await books.charge("2027-03-05T12:00:00Z");
    let stops = 0;
    while (!(await payments(takingsSaying(), stoppingAt(db, stops + 1))).posted) {
      expect([await db.moneyIn.count(), await books.entries(), await db.ledgerPeriod.count()]).toEqual([0, {}, 0]);
      expect(++stops).toBeLessThan(10);
    }
    // The month, the entry and the payment.
    expect(stops).toBeGreaterThanOrEqual(3);
    expect(await books.accounts()).toMatchObject({ "coinflow:held": 940 });
  });
});

describe("refunds", () => {
  /** A $9.99 payment of 5 March that is in the books, and its row there. */
  async function paid(more: { until?: string; cents?: number } = {}) {
    const id = await books.charge("2027-03-05T12:00:00Z", more);
    await payments();
    return { id, moneyIn: await db.moneyIn.findUniqueOrThrow({ where: { paymentId: "pay-" + id } }) };
  }
  /** One a maker brought, whose fan line is on March's statement. */
  async function brought() {
    const maker = await books.person(),
      { id, moneyIn } = await paid();
    await books.close("2027-03");
    await db.studioLine.create({
      data: { makerUserId: maker, period: "2027-03", kind: "fan", refId: moneyIn.id, cents: 235, at: NOW },
    });
    return { maker, id };
  }

  it("takes back what each side got on the day it was paid, and Ruken bears the fee", async () => {
    const id = await books.charge("2027-03-05T12:00:00Z"),
      says = takingsSaying({ ["pay-" + id]: { feeCents: 59, taxCents: 80, refundFeeCents: 25 } });
    await books.refund(id, "2027-03-05T18:00:00Z");
    // It waits for its payment.
    expect(await refunds(says)).toEqual(did({ waiting: 1 }));
    await payments(says);
    expect(await refunds(says)).toEqual(did({ posted: 1 }));
    expect(await books.accounts()).toEqual({ "coinflow:held": -84, "platform:costs": 84 });
    expect(await books.accounts(`refund:refund-${id}:fee`)).toEqual({ "coinflow:held": -25, "platform:costs": 25 });
    expect(await db.moneyBack.findMany()).toMatchObject([
      {
        turn: 1,
        kind: "refund",
        refId: "refund-" + id,
        period: "2027-03",
        cents: 999,
        taxCents: 80,
        makersCents: 430,
        fanCents: 0,
        rukenCents: 430,
        lostCents: 59,
      },
    ]);
    expect(await refunds(says)).toEqual(did({}));
  });

  it("waits until the provider says what giving it back cost", async () => {
    const { id } = await paid(),
      pay = "pay-" + id;
    await books.refund(id, "2027-03-20T12:00:00Z");
    for (const costs of [{ wait: true as const }, { feeCents: 59, taxCents: 0 }])
      expect(await refunds(takingsSaying({ [pay]: costs }))).toEqual(did({ waiting: 1 }));
    expect(await db.moneyBack.count()).toBe(0);
    // March closed meanwhile, so April gives it back.
    await books.close("2027-03");
    await refunds();
    expect(await books.accounts("refund:refund-" + id)).toEqual({
      "coinflow:held": -999,
      "pool:premium:2027-04": 470,
      "platform:revenue:premium": 470,
      "platform:costs": 59,
    });
  });

  it("takes a fan's part from the maker who brought them, once it is on a statement", async () => {
    const { maker, id } = await brought();
    await books.refund(id, "2027-04-10T12:00:00Z");
    await Promise.all([refunds(), refunds()]);
    expect(await books.accounts("refund:refund-" + id)).toEqual({
      "coinflow:held": -999,
      "pool:premium:2027-04": 235,
      "studios:2027-04": 235,
      "platform:revenue:premium": 470,
      "platform:costs": 59,
    });
    const [back, ...more] = await db.moneyBack.findMany();
    expect([back, more]).toMatchObject([{ makersCents: 235, fanCents: 235, rukenCents: 470, lostCents: 59 }, []]);
    expect(await db.studioLine.findMany({ where: { kind: "fan_back" } })).toMatchObject([
      { makerUserId: maker, period: "2027-04", refId: back!.id, cents: -235 },
    ]);
  });

  it("takes no more from a maker past their last day than they are still owed, and nothing from one who is gone", async () => {
    // A fan's part of 235. It is still owed while March isn't final. After that, `owed` is all there is, held or not.
    for (const { lastDay, status = "active", owed, hold, taken } of [
      { lastDay: "2027-04-12", owed: 0, taken: 235 },
      { lastDay: "2027-04-11", taken: 235 },
      { lastDay: "2027-04-11", owed: 100, taken: 100 },
      { lastDay: "2027-04-11", owed: 0, taken: 0 },
      { status: "deleted", owed: 100, taken: 0 },
      { lastDay: "2027-04-11", owed: 100, hold: "held", taken: 100 },
      { lastDay: "2027-04-11", owed: 100, hold: "paid", taken: 100 },
      { lastDay: "2027-04-11", owed: 100, hold: "fake", taken: 0 },
    ] as {
      lastDay?: string;
      status?: "active" | "deleted";
      owed?: number;
      hold?: "held" | "paid" | "fake";
      taken: number;
    }[]) {
      await books.clear();
      const { maker, id } = await brought(),
        says = `${lastDay} ${status} ${owed} ${hold}`;
      if (owed !== undefined)
        await db.ledgerPeriod.update({ where: { period: "2027-03" }, data: { state: "final", finalAt: NOW } });
      if (owed)
        await asRequest(db, () =>
          inLedger(async tx => {
            await tx.ledgerPeriod.create({ data: { period: "2027-04" } });
            await postEntry(tx, {
              key: "fix:owed",
              period: toMonth("2027-04"),
              kind: "correction",
              lines: [
                ["platform:costs", BigInt(owed)],
                [`maker:${maker}:payable`, -BigInt(owed)],
              ],
            });
            if (!hold) return;
            const part = BigInt(owed),
              entry = { period: toMonth("2027-04"), kind: "correction" as const };
            await tx.moneyHold.create({
              data: {
                id: "h",
                studioUserId: maker,
                period: "2027-03",
                cents: owed,
                says: "A look",
                state: hold,
                byId: "staff",
                at: NOW,
                parts: { create: { userId: maker, cents: owed } },
              },
            });
            await postEntry(tx, {
              ...entry,
              key: "hold:h",
              lines: [
                [`maker:${maker}:payable`, part],
                ["held:h", -part],
              ],
            });
            if (hold === "paid")
              await postEntry(tx, {
                ...entry,
                key: "hold:h:paid",
                lines: [
                  ["held:h", part],
                  [`maker:${maker}:payable`, -part],
                ],
              });
            if (hold === "fake")
              await postEntry(tx, {
                ...entry,
                key: "hold:h:fake",
                lines: [
                  ["held:h", part],
                  ["pool:premium:2027-04", -part],
                ],
              });
          }),
        );
      await db.user.update({ where: { id: maker }, data: { status } });
      if (lastDay) await db.moneyLeaving.create({ data: { userId: maker, lastDay: new Date(lastDay), at: NOW } });
      await books.refund(id, "2027-04-10T12:00:00Z");
      await refunds();
      expect(await books.accounts("refund:refund-" + id), says).toEqual({
        "coinflow:held": -999,
        "pool:premium:2027-04": 235,
        "platform:revenue:premium": 470,
        "platform:costs": 294 - taken,
        ...(taken && { "studios:2027-04": taken }),
      });
      expect(await db.moneyBack.findMany(), says).toMatchObject([
        { makersCents: 235, fanCents: taken, lostCents: 294 - taken },
      ]);
      expect(
        (await db.studioLine.findMany({ where: { kind: "fan_back" } })).map(({ cents }) => cents),
        says,
      ).toEqual(taken ? [-taken] : []);
    }
  });

  it("moves no pool for a payment that still waits, and the open one after it was split", async () => {
    const year = { until: "2028-03-05T12:00:00Z", cents: 9990 },
      waits = await paid(year),
      split = await paid(year);
    await asRequest(db, () =>
      inLedger(async tx => {
        await tx.ledgerPeriod.create({ data: { period: "2028-03" } });
        await postEntry(tx, {
          key: `later:${split.id}`,
          period: toMonth("2028-03"),
          kind: "payment",
          lines: [
            ["membership:later", 9670n],
            ["pool:premium:2028-03", -4835n],
            ["platform:revenue:premium", -4835n],
          ],
        });
      }),
    );
    for (const { id } of [waits, split]) await books.refund(id, "2028-03-08T12:00:00Z");
    await refunds();
    expect(await books.accounts("refund:refund-" + waits.id)).toEqual({
      "coinflow:held": -9990,
      "membership:later": 9670,
      "platform:costs": 320,
    });
    expect(await books.accounts("refund:refund-" + split.id)).toEqual({
      "coinflow:held": -9990,
      "pool:premium:2028-03": 4835,
      "platform:revenue:premium": 4835,
      "platform:costs": 320,
    });
    expect(await books.accounts()).not.toHaveProperty("membership:later");
  });

  it("costs Ruken alone after a lost dispute, and everyone their part again once that was turned round", async () => {
    const turn = (moneyInId: string, turn: number) =>
      db.moneyBack.create({
        data: {
          moneyInId,
          turn,
          kind: turn % 2 ? "dispute" : "reversed",
          refId: "d",
          period: "2027-03",
          cents: 999,
          taxCents: 0,
          makersCents: 470,
          fanCents: 0,
          rukenCents: 470,
          lostCents: 59,
          at: NOW,
        },
      });
    const lost = await paid(),
      won = await paid();
    await turn(lost.moneyIn.id, 1);
    await turn(won.moneyIn.id, 1);
    await turn(won.moneyIn.id, 2);
    for (const { id } of [lost, won]) await books.refund(id, "2027-03-20T12:00:00Z");
    expect(await refunds()).toEqual(did({ posted: 2 }));
    expect(await books.accounts("refund:refund-" + lost.id)).toEqual({ "coinflow:held": -999, "platform:costs": 999 });
    expect(await db.moneyBack.count({ where: { moneyInId: lost.moneyIn.id } })).toBe(1);
    expect(await books.accounts("refund:refund-" + won.id)).toMatchObject({
      "pool:premium:2027-03": 470,
      "platform:costs": 59,
    });
    expect(await db.moneyBack.findFirst({ where: { moneyInId: won.moneyIn.id, kind: "refund" } })).toMatchObject({
      turn: 3,
    });
  });

  it("leaves one of another amount than its payment alone", async () => {
    const id = await books.charge("2027-03-05T12:00:00Z");
    await db.moneyIn.create({
      data: {
        kind: "membership",
        sourceId: id,
        paymentId: "pay-" + id,
        period: "2027-03",
        cents: 998,
        taxCents: 0,
        feeCents: 59,
        makersCents: 469,
        rukenCents: 470,
        rules: 1,
        at: NOW,
      },
    });
    await books.refund(id, "2027-03-20T12:00:00Z");
    expect(await refunds()).toEqual(did({ odd: [{ id: "refund-" + id, why: "amount" }] }));
    expect([await books.entries(), await db.moneyBack.count()]).toEqual([{}, 0]);
  });

  it("keeps all of a refund or none of it, wherever it stops", async () => {
    const { id } = await brought(),
      before = await books.accounts(),
      says = takingsSaying({ ["pay-" + id]: { feeCents: 59, taxCents: 0, refundFeeCents: 25 } });
    await books.refund(id, "2027-04-10T12:00:00Z");
    let stops = 0;
    while (!(await refunds(says, { on: stoppingAt(db, stops + 1) })).posted) {
      expect([
        await books.accounts(),
        await db.moneyBack.count(),
        await db.studioLine.count({ where: { kind: "fan_back" } }),
      ]).toEqual([before, 0, 0]);
      expect(++stops).toBeLessThan(10);
    }
    // The month, what went back, the maker's line and both entries.
    expect(stops).toBeGreaterThanOrEqual(5);
    expect(await books.accounts()).toMatchObject({ "coinflow:held": 940 - 999 - 25, "platform:costs": 84 });
  });
});

describe("the daily job", () => {
  const root = { auth: { production: false }, jobs: { secret: "expected" } };
  const job = () =>
    asRequest(db, async () =>
      POST({
        request: new Request("https://example.test/jobs/money", {
          method: "POST",
          headers: { authorization: "Bearer expected" },
        }),
        locals: { root },
      } as never),
    );

  it("posts a payment and its refund in one run", async () => {
    await books.refund(await books.charge("2027-03-05T12:00:00Z"), "2027-03-05T18:00:00Z");
    const answer = await job();
    expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(await answer.json()).toMatchObject({
      did: { payments: did({ posted: 1 }), refunds: did({ posted: 1 }), disputes: did({}) },
      failed: [],
    });
    expect(await books.accounts()).toEqual({ "coinflow:held": -59, "platform:costs": 59 });
  });

  it("posts nothing on books it didn't begin, closes none, says so, and still runs the other steps", async () => {
    await books.close("2026-11");
    await books.charge("2027-03-05T12:00:00Z");
    const answer = await job();
    expect(answer.status).toBe(500);
    expect(await answer.json()).toMatchObject({
      did: { refunds: did({}), disputes: did({}), later: did({}) },
      failed: ["payments", "months"],
    });
    expect(await books.entries()).toEqual({});
  });

  it("posts nothing on books that hold an entry and no payment", async () => {
    await books.stranger("2027-03", { idempotencyKey: "paid:older" });
    await books.charge("2027-03-05T12:00:00Z");
    expect(await payments().catch(error => error)).toBeInstanceOf(OlderBooks);
    expect(await books.entries()).toEqual({ "paid:older": "2027-03" });
  });

  /** The job by a clock that moves only when `asked` moves it, with 20 ms for each answer. */
  const run = (takings: Takings, clock = new TestClock("2027-04-12T09:17:00Z")) =>
    asRequest(db, () => runMoneyDay(root as never, clock, takings, 20));

  it("still answers and adds up play when the provider never answers, and posts the payment the next day", async () => {
    await books.charge("2027-03-05T12:00:00Z");
    expect(await run(takingsSaying({}, () => new Promise(() => {})))).toMatchObject({
      did: {
        payments: did({ failed: 1 }),
        refunds: did({}),
        disputes: did({}),
        play: did({ posted: 38 }),
        months: did({}),
      },
      failed: ["payments"],
    });
    expect(await books.entries()).toEqual({});
    expect(await run(takingsSaying())).toMatchObject({ did: { payments: did({ posted: 1 }) }, failed: [] });
  });

  it("ends a step after three calls in a row with no answer, and one with an answer begins the count again", async () => {
    for (const day of ["05", "06", "07", "08", "09", "10", "11"]) await books.charge(`2027-03-${day}T12:00:00Z`);
    let asked = 0;
    // The third one is answered.
    expect(
      await run(
        takingsSaying({}, () => (++asked === 3 ? Promise.resolve() : new Promise(() => {}))),
        new TestClock("2027-04-09T09:17:00Z"),
      ),
    ).toMatchObject({
      did: { payments: did({ posted: 1, failed: 5, left: 1 }), refunds: did({}), months: did({ waiting: 1 }) },
      failed: ["payments"],
    });
    expect(asked).toBe(6);
  });

  it("begins elsewhere each day, so three payments that never get an answer hold up no other for long", async () => {
    const silent = ["silent1", "silent2", "silent3"];
    for (const id of [...silent, "answers"]) await books.charge("2027-03-05T12:00:00Z", { id });
    const says = takingsSaying(),
      costs: Takings["costs"] = payment => (payment.id === "pay-answers" ? says.costs(payment) : new Promise(() => {}));
    // By their hashes, `answers` is the last of the four on the 17th.
    for (const [day, posted] of [
      ["17", {}],
      ["18", { "membership:answers": "2027-03" }],
    ] as const) {
      await run({ ...says, costs }, new TestClock(`2027-04-${day}T09:17:00Z`));
      expect(await books.entries(), day).toEqual(posted);
    }
  });

  it("asks for no payment after 4 minutes and no refund after 6, says how many are left, and goes on the next day", async () => {
    const given = [await books.charge("2027-03-05T12:00:00Z"), await books.charge("2027-03-06T12:00:00Z")];
    await run(takingsSaying(), new TestClock("2027-04-11T09:17:00Z"));
    for (const id of given) await books.refund(id, "2027-03-09T12:00:00Z");
    for (const day of ["10", "11", "12"]) await books.charge(`2027-03-${day}T12:00:00Z`);
    const clock = new TestClock("2027-04-12T09:17:00Z"),
      slow = takingsSaying({}, async () => clock.advance({ minutes: 2 }));
    expect(await run(slow, clock)).toMatchObject({
      did: {
        payments: did({ posted: 2, left: 1 }),
        refunds: did({ posted: 1, left: 1 }),
        disputes: did({}),
        play: did({ posted: 1 }),
      },
      failed: ["payments", "refunds"],
    });
    expect(await run(takingsSaying())).toMatchObject({
      did: { payments: did({ posted: 1 }), refunds: did({ posted: 1 }) },
      failed: [],
    });
  });

  it("splits no payment for longer than 31 days on a day the disputes aren't all known, and does it the next day", async () => {
    const id = await books.charge("2027-03-05T18:00:00Z", { until: "2028-03-05T18:00:00Z", cents: 9990 }),
      at = new Date("2028-03-01T12:00:00Z");
    expect(await run(takingsSaying())).toMatchObject({
      did: { payments: did({ posted: 1 }), later: did({}) },
      failed: [],
    });
    // The provider can't say, one can't be read, and one is about a payment nobody knows.
    const nobodys = {
      id: "dp",
      paymentId: "nobodys",
      cents: 499,
      feeCents: 0,
      reason: "fraudulent",
      openedAt: at,
      respondBy: at,
      state: "open" as const,
    };
    const days = [
      ["06", { down: true }],
      ["07", [{ unread: true }]],
      ["08", [nobodys]],
    ] satisfies [string, Awaited<ReturnType<Takings["disputes"]>>][];
    for (const [day, says] of days) {
      const answer = await run(
        { ...takingsSaying(), disputes: async () => says },
        new TestClock(`2028-03-${day}T09:17:00Z`),
      );
      expect([answer.failed?.includes("disputes"), answer.did?.later], day).toEqual([true, undefined]);
    }
    expect(await books.entries()).not.toHaveProperty("later:" + id);
    expect(await run(takingsSaying(), new TestClock("2028-03-09T09:17:00Z"))).toMatchObject({
      did: { later: did({ posted: 1 }) },
    });
    expect(await books.entries()).toMatchObject({ ["later:" + id]: "2028-03" });
  });

  it("names the step that found something that doesn't fit, and logs its id and why", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z");
    const twice = await books.charge("2027-03-07T12:00:00Z", { paymentId: "pay-" + sale }),
      log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const answer = await run(takingsSaying()),
        odd = answer.did?.payments?.odd ?? [];
      expect(answer).toMatchObject({ did: { payments: { posted: 1 } }, failed: ["payments"] });
      expect([[sale], [twice]]).toContainEqual(odd.map(({ id }) => id));
      expect(log.mock.calls).toEqual([[`${odd[0]!.id} doesn't fit the books: clash`]]);
    } finally {
      log.mockRestore();
    }
  });

  it("never asks the provider while it holds the ledger", async () => {
    const free: boolean[] = [],
      says = takingsSaying({}, async () => {
        const [row] = await db.$queryRaw<
          { free: boolean }[]
        >`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS free`;
        free.push(row!.free);
      });
    await books.refund(await books.charge("2027-03-05T12:00:00Z"), "2027-03-05T18:00:00Z");
    await payments(says);
    await refunds(says);
    expect(free).toEqual([true, true]);
  });

  it("asks nothing of the database while money is off", async () => {
    // Outside a request there is no database, so a query would throw.
    expect(
      await runMoneyDay({ auth: { ...root.auth, production: true } } as never, new TestClock("2027-04-12T09:17:00Z")),
    ).toEqual({ idle: true });
  });
});
