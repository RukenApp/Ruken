import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import pg from "pg";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { runMoneyDay } from "../../../src/features/money/daily.ts";
import { fightDispute, giveDisputeBack } from "../../../src/features/money/disputes.ts";
import type { ProviderDispute, Takings } from "../../../src/features/money/ports.ts";
import {
  agreeToGiveBack,
  canGiveBack,
  DisputeOver,
  NoDisputes,
  postDisputes,
} from "../../../src/features/money/store/disputes.ts";
import { FIX_ASK, GIVE_BACK_ASK, ODD_MONEY } from "../../../src/features/money/store/fixes.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { asRequest, booksIn, moneyDay, stoppingAt, takingsSaying } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every expected number was worked out apart from the code. With the fake's fee, $4.99 is 44 of fee, 319 for the maker and 136 for
// Ruken, and $9.99 is 59 of fee, 470 for the pool and 470 for Ruken.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>, sql: pg.Client;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

const NOW = new Date("2027-04-12T09:17:00Z"),
  DAY = 864e5,
  root = { auth: { production: false } } as never;
type Said = Awaited<ReturnType<Takings["answer"]>>;
type State = ProviderDispute["state"];
/** What the provider was told, in order. */
let asked: [id: string, how: object][];
beforeEach(async () => {
  asked = [];
  await books.clear();
});

const did = (counted: object) => ({ posted: 0, waiting: 0, odd: [], failed: 0, left: 0, ...counted });
/** The dispute of one payment, opened on 20 March. */
const dispute = (payment: string, state: State = "open", more: Partial<ProviderDispute> = {}): ProviderDispute => ({
  id: "dp-" + payment,
  paymentId: "pay-" + payment,
  cents: 499,
  feeCents: 0,
  reason: "fraudulent",
  openedAt: new Date("2027-03-20T12:00:00Z"),
  respondBy: new Date("2027-04-20T12:00:00Z"),
  state,
  ...more,
});
const says = (listed: Awaited<ReturnType<Takings["disputes"]>>, answer: Said = "done"): Takings => ({
  ...takingsSaying(),
  disputes: async () => listed,
  answer: async (id, how) => {
    asked.push([id, how]);
    return answer;
  },
});
const payments = (now = NOW) => asRequest(db, () => postPayments(moneyDay(takingsSaying(), now)));
const refunds = () => asRequest(db, () => postRefunds(moneyDay(takingsSaying(), NOW)));
const run = (listed: Awaited<ReturnType<Takings["disputes"]>>, { now = NOW, on = db, answer = "done" as Said } = {}) =>
  asRequest(on, () => postDisputes(moneyDay(says(listed, answer), now)));
/** A sale of 6 March that is in the books. */
async function sold() {
  const maker = await books.person(),
    game = await books.game(maker),
    sale = await books.sale(game, maker, "2027-03-06T12:00:00Z");
  await payments();
  return { maker, game, sale };
}
/** A membership payment of 5 March that is in the books. */
async function paid(more: { until?: string; cents?: number } = {}) {
  const id = await books.charge("2027-03-05T12:00:00Z", more);
  await payments();
  return { id, moneyIn: await db.moneyIn.findUniqueOrThrow({ where: { paymentId: "pay-" + id } }) };
}
const ours = (payment: string) => db.moneyDispute.findUniqueOrThrow({ where: { providerDisputeId: "dp-" + payment } });
/** What one move of a payment's dispute did to the accounts. */
const moved = async (payment: string, move: string) => books.accounts(`dispute:${(await ours(payment)).id}:${move}`);
const backs = () => db.moneyBack.findMany({ orderBy: [{ moneyInId: "asc" }, { turn: "asc" }] });
const lines = () => db.studioLine.findMany({ where: { kind: { not: "fan" } }, orderBy: { at: "asc" } });

/** The books after one $4.99 sale of March, by what is written of its dispute. A loss in April comes off April's statement. */
const BOOKS: Record<State, Record<string, number>> = (() => {
  const sale = { "coinflow:held": 455, "studios:2027-03": -319, "platform:revenue:extras": -136 },
    open = { ...sale, "coinflow:held": -44, "bank:disputed": 499 };
  return {
    open,
    answered: open,
    won: sale,
    lost: { "coinflow:held": -44, "studios:2027-03": -319, "studios:2027-04": 319, "platform:costs": 44 },
  };
})();

describe("what the provider says", () => {
  // We wrote, it says, and then we have written, with that turn.
  it.each([
    ["open", "open", "open", 0],
    ["open", "answered", "answered", 0],
    ["open", "won", "won", 0],
    ["open", "lost", "lost", 1],
    ["answered", "open", "answered", 0],
    ["answered", "answered", "answered", 0],
    ["answered", "won", "won", 0],
    ["answered", "lost", "lost", 1],
    ["won", "open", "won", 0],
    ["won", "answered", "won", 0],
    ["won", "won", "won", 0],
    ["won", "lost", "lost", 1],
    ["lost", "open", "lost", 1],
    ["lost", "answered", "lost", 1],
    ["lost", "won", "won", 2],
    ["lost", "lost", "lost", 1],
  ] as const)("we wrote %s and it says %s: %s, turn %i", async (wrote, now, state, turn) => {
    const { sale } = await sold();
    expect(await run([dispute(sale, wrote)])).toEqual(did({ posted: 1 }));
    expect(await books.accounts()).toEqual(BOOKS[wrote]);
    expect(await run([dispute(sale, now)])).toEqual(did(wrote === state ? {} : { posted: 1 }));
    // Nobody here answered it, whatever the provider says.
    expect(await ours(sale)).toMatchObject({
      state,
      turn,
      answer: null,
      answeredAt: null,
      endedAt: state === "won" || state === "lost" ? NOW : null,
    });
    expect(await books.accounts()).toEqual(BOOKS[state]);
    // One that is gone from the list changes nothing.
    expect(await run([])).toEqual(did({}));
    expect([await books.accounts(), (await ours(sale)).state, asked]).toEqual([BOOKS[state], state, []]);
  });

  it("writes a new one down with its fee, also one that was lost before we saw it", async () => {
    const { sale } = await sold();
    await run([dispute(sale, "lost", { feeCents: 1500 })]);
    const { id, ...row } = await ours(sale),
      key = `dispute:${id}`;
    expect(row).toMatchObject({
      cents: 499,
      feeCents: 1500,
      reason: "fraudulent",
      state: "lost",
      turn: 1,
      openedAt: new Date("2027-03-20T12:00:00Z"),
      respondBy: new Date("2027-04-20T12:00:00Z"),
      endedAt: NOW,
    });
    expect(await books.entries()).toEqual({
      ["extra:" + sale]: "2027-03",
      [`${key}:opened`]: "2027-03",
      [`${key}:fee`]: "2027-03",
      [`${key}:lost:1`]: "2027-04",
    });
    expect(await books.accounts()).toEqual({ ...BOOKS.lost, "coinflow:held": -1544, "platform:costs": 1544 });
  });

  it("takes the first fee it hears of, once", async () => {
    const { sale } = await sold();
    await run([dispute(sale)]);
    await run([dispute(sale, "lost", { feeCents: 1500 })]);
    await run([dispute(sale, "won", { feeCents: 2000 })]);
    expect([await moved(sale, "fee"), (await ours(sale)).feeCents]).toEqual([
      { "coinflow:held": -1500, "platform:costs": 1500 },
      1500,
    ]);
  });

  it("posts a fee that is named after the last move, once", async () => {
    const { sale } = await sold();
    await run([dispute(sale, "won")]);
    expect(await run([dispute(sale, "won", { feeCents: 1500 })])).toEqual(did({ posted: 1 }));
    for (const feeCents of [1500, 2000]) expect(await run([dispute(sale, "won", { feeCents })])).toEqual(did({}));
    await run([dispute(sale, "lost", { feeCents: 2000 })]);
    expect([await moved(sale, "fee"), (await ours(sale)).feeCents]).toEqual([
      { "coinflow:held": -1500, "platform:costs": 1500 },
      1500,
    ]);
  });

  it("opens no month that hasn't begun, whatever the provider's clock says", async () => {
    const { sale } = await sold();
    await run([dispute(sale, "open", { openedAt: new Date("2027-05-01T12:00:00Z") })]);
    expect((await ours(sale)).openedAt).toEqual(NOW);
    expect(Object.values(await books.entries()).sort()).toEqual(["2027-03", "2027-04"]);
  });

  it("gives a maker their $3.19 back when a lost one is turned round, in the month that is open then", async () => {
    const { maker, game, sale } = await sold(),
      later = new Date("2027-05-12T09:17:00Z");
    await Promise.all([run([dispute(sale, "lost")]), run([dispute(sale, "lost")])]);
    await books.close("2027-03", "2027-04");
    await Promise.all([run([dispute(sale, "won")], { now: later }), run([dispute(sale, "won")], { now: later })]);
    expect(await books.accounts()).toEqual({
      "coinflow:held": 455,
      "studios:2027-03": -319,
      "studios:2027-04": 319,
      "studios:2027-05": -319,
      "platform:revenue:extras": -136,
    });
    const parts = {
        refId: (await ours(sale)).id,
        cents: 499,
        taxCents: 0,
        makersCents: 319,
        fanCents: 0,
        rukenCents: 136,
        lostCents: 44,
      },
      rows = await backs();
    expect(rows).toMatchObject([
      { ...parts, turn: 1, kind: "dispute", period: "2027-04" },
      { ...parts, turn: 2, kind: "reversed", period: "2027-05" },
    ]);
    expect(await lines()).toMatchObject([
      { kind: "dispute", makerUserId: maker, gameId: game, refId: rows[0]!.id, period: "2027-04", cents: -319 },
      { kind: "dispute_back", makerUserId: maker, gameId: game, refId: rows[1]!.id, period: "2027-05", cents: 319 },
    ]);
  });

  it("follows one that is won, lost, won and lost", async () => {
    const { sale } = await sold();
    for (const state of ["won", "lost", "won", "lost"] as const) {
      await run([dispute(sale, state)]);
      expect(await books.accounts()).toEqual(BOOKS[state]);
    }
    const key = `dispute:${(await ours(sale)).id}`;
    expect(Object.keys(await books.entries()).sort()).toEqual(
      [`${key}:lost:1`, `${key}:lost:3`, `${key}:opened`, `${key}:reversed:2`, `${key}:won`, "extra:" + sale].sort(),
    );
    expect((await backs()).map(({ turn, kind }) => [turn, kind])).toEqual([
      [1, "dispute"],
      [2, "reversed"],
      [3, "dispute"],
    ]);
    expect((await lines()).map(({ cents }) => cents).sort()).toEqual([-319, -319, 319]);
  });

  it("gives back what a fee above the price cost", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z");
    await asRequest(db, () =>
      postPayments(moneyDay(takingsSaying({ ["pay-" + sale]: { feeCents: 600, taxCents: 0 } }), NOW)),
    );
    const before = await books.accounts();
    await run([dispute(sale, "lost")]);
    expect(await moved(sale, "lost:1")).toEqual({
      "bank:disputed": -499,
      "platform:revenue:extras": -101,
      "platform:costs": 600,
    });
    await run([dispute(sale, "won")]);
    expect(await books.accounts()).toEqual(before);
  });

  it("keeps all of it or none, wherever it stops", async () => {
    const { sale } = await sold(),
      before = await books.accounts();
    let stops = 0;
    while (!(await run([dispute(sale, "lost", { feeCents: 1500 })], { on: stoppingAt(db, stops + 1) })).posted) {
      expect([
        await books.accounts(),
        await db.moneyDispute.count(),
        await db.moneyBack.count(),
        await db.studioLine.count(),
      ]).toEqual([before, 0, 0, 0]);
      expect(++stops).toBeLessThan(12);
    }
    // The dispute, its opening and fee, what went back, the maker's line and the loss, and a month twice.
    expect(stops).toBeGreaterThanOrEqual(7);
    expect(await books.accounts()).toMatchObject({ "coinflow:held": -1544, "platform:costs": 1544 });
  });

  it("asks 90 days back, and as far as the oldest one that isn't decided", async () => {
    const since: number[] = [],
      look = () =>
        asRequest(db, () =>
          postDisputes(
            moneyDay(
              {
                ...says([]),
                disputes: async from => {
                  since.push(+from);
                  return [];
                },
              },
              NOW,
            ),
          ),
        );
    const { sale } = await sold(),
      openedAt = new Date("2026-12-24T12:00:00Z");
    await look();
    await run([dispute(sale, "open", { openedAt })]);
    await look();
    await run([dispute(sale, "won", { openedAt })]);
    await look();
    expect(since).toEqual([+NOW - 90 * DAY, +openedAt, +NOW - 90 * DAY]);
    // That date is before the payment, so its entry went with the payment and not into a month of its own.
    expect(await db.ledgerPeriod.findFirst({ orderBy: { period: "asc" } })).toMatchObject({ period: "2027-03" });
  });
});

describe("what doesn't fit", () => {
  it("writes no row for a payment that isn't posted yet, and takes it up once it is", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z");
    expect(await run([dispute(sale)])).toEqual(did({ waiting: 1 }));
    expect([await db.moneyDispute.count(), await books.entries()]).toEqual([0, {}]);
    await payments();
    expect(await run([dispute(sale)])).toEqual(did({ posted: 1 }));
  });

  it("shows one whose payment nobody has, or a fix settled, as those never come", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T12:00:00Z");
    expect(await run([dispute("nobody"), dispute(sale)])).toEqual(
      did({ waiting: 1, odd: [{ id: "dp-nobody", why: "payment" }] }),
    );
    await db.staffAsk.create({
      data: {
        kind: FIX_ASK,
        subjectKind: ODD_MONEY,
        subjectId: sale,
        why: "One payment came as two.",
        askedById: maker,
        askedAt: NOW,
        answer: "yes",
        answeredById: await books.person(),
        answeredAt: NOW,
      },
    });
    expect(await run([dispute(sale)])).toEqual(did({ odd: [{ id: "dp-" + sale, why: "payment" }] }));
    expect([await db.moneyDispute.count(), await books.entries()]).toEqual([0, {}]);
  });

  it("leaves one of another amount alone, and one that names another payment than before", async () => {
    const { sale } = await sold(),
      other = await sold();
    expect(await run([dispute(sale, "lost", { cents: 498 })])).toEqual(
      did({ odd: [{ id: "dp-" + sale, why: "amount" }] }),
    );
    expect(await db.moneyDispute.count()).toBe(0);
    await run([dispute(sale)]);
    const before = await books.accounts();
    expect(await run([dispute(sale, "lost", { paymentId: "pay-" + other.sale })])).toEqual(
      did({ odd: [{ id: "dp-" + sale, why: "clash" }] }),
    );
    expect(await books.accounts()).toEqual(before);
  });

  it("counts one that can't be read as failed, and posts the others", async () => {
    const { sale } = await sold();
    expect(await run([{ unread: true }, dispute(sale)])).toEqual(did({ posted: 1, failed: 1 }));
  });

  it("shows the day as failed when the provider can't say, or never does", async () => {
    const { sale } = await sold();
    await run([dispute(sale)]);
    expect(await run({ down: true }).catch(error => error)).toBeInstanceOf(NoDisputes);
    const silent = { ...says([]), disputes: () => new Promise<never>(() => {}) };
    expect(await asRequest(db, () => runMoneyDay(root, new TestClock(NOW.toISOString()), silent, 20))).toMatchObject({
      failed: ["disputes"],
    });
    expect(await books.accounts()).toEqual(BOOKS.open);
  });
});

describe("a payment is given back once", () => {
  const nine = { cents: 999 };

  it("costs Ruken alone when it was refunded before, and only Ruken gets it back", async () => {
    const { id } = await paid();
    await books.refund(id, "2027-03-19T12:00:00Z");
    await refunds();
    await run([dispute(id, "lost", nine)]);
    expect(await moved(id, "lost:1")).toEqual({ "bank:disputed": -999, "platform:costs": 999 });
    await run([dispute(id, "won", nine)]);
    expect(await moved(id, "reversed:2")).toEqual({ "coinflow:held": 999, "platform:costs": -999 });
    expect([(await backs()).map(({ kind }) => kind), await lines()]).toEqual([["refund"], []]);
  });

  it("is Ruken's alone from a refund after the loss on, at every turn", async () => {
    const { id } = await paid();
    await run([dispute(id, "lost", nine)]);
    expect(await moved(id, "lost:1")).toEqual({
      "bank:disputed": -999,
      "pool:premium:2027-04": 470,
      "platform:revenue:premium": 470,
      "platform:costs": 59,
    });
    await books.refund(id, "2027-04-12T08:00:00Z");
    await refunds();
    for (const state of ["won", "lost", "won"] as const) await run([dispute(id, state, nine)]);
    for (const turn of ["reversed:2", "reversed:4"])
      expect(await moved(id, turn), turn).toEqual({ "coinflow:held": 999, "platform:costs": -999 });
    expect(await moved(id, "lost:3")).toEqual({ "coinflow:held": -999, "platform:costs": 999 });
    expect((await backs()).map(({ turn, kind }) => [turn, kind])).toEqual([[1, "dispute"]]);
  });

  it("takes a maker's part for the first of two disputes on one payment, and gives it back with that one", async () => {
    const { sale } = await sold(),
      second = (state: State) => dispute(sale, state, { id: "dp-second" });
    await run([dispute(sale, "lost"), second("lost")]);
    await run([dispute(sale, "lost"), second("won")]);
    expect((await backs()).map(({ kind }) => kind)).toEqual(["dispute"]);
    await run([dispute(sale, "won"), second("won")]);
    expect((await backs()).map(({ kind }) => kind)).toEqual(["dispute", "reversed"]);
    expect(await books.accounts()).toEqual(BOOKS.won);
  });

  it("goes back to the maker when the first of two is turned round, while the second stays lost", async () => {
    const { sale } = await sold(),
      second = (state: State) => dispute(sale, state, { id: "dp-second" });
    await run([dispute(sale, "lost"), second("lost")]);
    await run([dispute(sale, "won"), second("lost")]);
    expect((await backs()).map(({ kind }) => kind)).toEqual(["dispute", "reversed"]);
    // The second loss is all Ruken's.
    expect(await books.accounts()).toEqual({
      "coinflow:held": -44,
      "studios:2027-03": -319,
      "platform:revenue:extras": -136,
      "platform:costs": 499,
    });
    await run([dispute(sale, "won"), second("won")]);
    expect(await books.accounts()).toEqual(BOOKS.won);
  });

  it("comes from the open month's pool, and goes back there, once a long payment was split", async () => {
    const { id } = await paid({ until: "2027-04-08T12:00:00Z" });
    expect(await books.accounts()).toEqual({ "coinflow:held": 940, "membership:later": -940 });
    await asRequest(db, () =>
      inLedger(async tx => {
        await tx.ledgerPeriod.create({ data: { period: "2027-04" } });
        await postEntry(tx, {
          key: `later:${id}`,
          period: toMonth("2027-04"),
          kind: "payment",
          lines: [
            ["membership:later", 940n],
            ["pool:premium:2027-04", -470n],
            ["platform:revenue:premium", -470n],
          ],
        });
      }),
    );
    await run([dispute(id, "lost", nine)]);
    expect(await moved(id, "lost:1")).toEqual({
      "bank:disputed": -999,
      "pool:premium:2027-04": 470,
      "platform:revenue:premium": 470,
      "platform:costs": 59,
    });
    await run([dispute(id, "won", nine)]);
    expect(await books.accounts()).toEqual({
      "coinflow:held": 940,
      "pool:premium:2027-04": -470,
      "platform:revenue:premium": -470,
    });
  });

  it("comes from what waits, and goes back there, while a long payment isn't split", async () => {
    const { id } = await paid({ until: "2028-03-05T12:00:00Z", cents: 9990 }),
      year = { cents: 9990 };
    await run([dispute(id, "lost", year)]);
    expect(await moved(id, "lost:1")).toEqual({
      "bank:disputed": -9990,
      "membership:later": 9670,
      "platform:costs": 320,
    });
    await run([dispute(id, "won", year)]);
    expect(await moved(id, "reversed:2")).toEqual({
      "coinflow:held": 9990,
      "membership:later": -9670,
      "platform:costs": -320,
    });
    expect(await books.accounts()).toEqual({ "coinflow:held": 9670, "membership:later": -9670 });
  });

  it("takes a fan's part from the maker who brought them, and gives it back to them", async () => {
    const maker = await books.person(),
      { id, moneyIn } = await paid();
    await books.close("2027-03");
    await db.studioLine.create({
      data: { makerUserId: maker, period: "2027-03", kind: "fan", refId: moneyIn.id, cents: 235, at: NOW },
    });
    await run([dispute(id, "lost", nine)]);
    const from = {
      "pool:premium:2027-04": 235,
      "studios:2027-04": 235,
      "platform:revenue:premium": 470,
      "platform:costs": 59,
    };
    expect(await moved(id, "lost:1")).toEqual({ ...from, "bank:disputed": -999 });
    await run([dispute(id, "won", nine)]);
    expect(await moved(id, "reversed:2")).toEqual({
      ...Object.fromEntries(Object.entries(from).map(([account, cents]) => [account, -cents])),
      "coinflow:held": 999,
    });
    const [taken, back] = await backs(),
      kept = await lines();
    expect([taken, back]).toMatchObject([
      { makersCents: 235, fanCents: 235 },
      { kind: "reversed", makersCents: 235, fanCents: 235, lostCents: 59 },
    ]);
    expect(kept).toHaveLength(2);
    expect(kept).toContainEqual(
      expect.objectContaining({ kind: "fan_back", makerUserId: maker, refId: taken!.id, cents: -235 }),
    );
    expect(kept).toContainEqual(
      expect.objectContaining({ kind: "dispute_back", makerUserId: maker, refId: back!.id, cents: 235 }),
    );
  });
});

describe("a maker who left", () => {
  it("pays back no more than they are still owed, and nothing once they are gone", async () => {
    // Their part is 319. It is still owed while March isn't final. After that, `owed` is all there is.
    for (const { owed, gone = false, taken } of [
      { taken: 319 },
      { owed: 100, taken: 100 },
      { owed: 0, taken: 0 },
      { gone: true, taken: 0 },
    ] as { owed?: number; gone?: boolean; taken: number }[]) {
      await books.clear();
      const { maker, sale } = await sold(),
        what = `owed ${owed}, gone ${gone}`;
      if (owed !== undefined) {
        await books.close("2027-03");
        await db.ledgerPeriod.update({ where: { period: "2027-03" }, data: { state: "final", finalAt: NOW } });
      }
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
          }),
        );
      if (gone) await db.user.update({ where: { id: maker }, data: { status: "deleted" } });
      else await db.moneyLeaving.create({ data: { userId: maker, lastDay: new Date("2027-04-11"), at: NOW } });
      await run([dispute(sale, "lost")]);
      expect(await moved(sale, "lost:1"), what).toEqual({
        "bank:disputed": -499,
        "platform:revenue:extras": 136,
        "platform:costs": 363 - taken,
        ...(taken && { "studios:2027-04": taken }),
      });
      expect(await backs(), what).toMatchObject([{ makersCents: taken, lostCents: 363 - taken }]);
      expect(
        (await lines()).map(({ cents }) => cents),
        what,
      ).toEqual(taken ? [-taken] : []);
      // Turned round, each gets back what was taken from them.
      await run([dispute(sale, "won")]);
      expect(await moved(sale, "reversed:2"), what).toEqual({
        "coinflow:held": 499,
        "platform:revenue:extras": -136,
        "platform:costs": taken - 363,
        ...(taken && { "studios:2027-04": -taken }),
      });
    }
  });

  it("gets nothing back once they are gone: it is Ruken's", async () => {
    const { maker, sale } = await sold();
    await run([dispute(sale, "lost")]);
    await db.user.update({ where: { id: maker }, data: { status: "deleted" } });
    await run([dispute(sale, "won")]);
    expect(await moved(sale, "reversed:2")).toEqual({
      "coinflow:held": 499,
      "platform:revenue:extras": -136,
      "platform:costs": -363,
    });
    expect((await backs())[1]).toMatchObject({ kind: "reversed", makersCents: 0, rukenCents: 136, lostCents: 363 });
    expect((await lines()).map(({ kind }) => kind)).toEqual(["dispute"]);
  });
});

describe("the days a lost payment was for", () => {
  /** A member whose payment of 5 April is for 30 days, or until then, and is in the books. */
  async function member(until = "2027-05-05T12:00:00Z") {
    const userId = await books.person(),
      id = await books.charge("2027-04-05T12:00:00Z", { userId, until }),
      currentPeriodEnd = new Date(until);
    await db.premiumMembership.create({
      data: {
        userId,
        provider: "fake",
        providerSubscriptionId: "sub:" + userId,
        plan: "monthly",
        state: "active",
        currentPeriodEnd,
      },
    });
    await payments();
    return { userId, id, lost: dispute(id, "lost", { cents: 999, openedAt: new Date("2027-04-10T12:00:00Z") }) };
  }
  const membership = (userId: string) => db.premiumMembership.findUniqueOrThrow({ where: { userId } });

  it("end after the money moved, also when the run stopped in between, and don't come back", async () => {
    const { userId, lost } = await member();
    let looks = 0;
    // It has time for the dispute and for nothing more.
    expect(
      await asRequest(db, () => postDisputes({ ...moneyDay(says([lost]), NOW), hasTime: () => looks++ < 1 })),
    ).toEqual(did({ posted: 1, left: 1 }));
    expect([(await db.moneyDispute.findFirstOrThrow()).state, (await membership(userId)).state]).toEqual([
      "lost",
      "active",
    ]);
    expect(await run([lost])).toEqual(did({}));
    const ended = await membership(userId);
    expect(ended).toMatchObject({ state: "ended", cancelAt: NOW });
    await run([lost], { now: new Date(+NOW + DAY) });
    await run([{ ...lost, state: "won" }]);
    expect(await membership(userId)).toEqual(ended);
  });

  it("leave a member who joined again alone", async () => {
    const { userId, lost } = await member();
    await run([lost]);
    await books.charge("2027-04-13T12:00:00Z", { userId });
    await db.premiumMembership.update({
      where: { userId },
      data: { state: "active", cancelAt: null, currentPeriodEnd: new Date("2027-05-13T12:00:00Z") },
    });
    const again = await membership(userId);
    await run([lost], { now: new Date("2027-04-14T09:17:00Z") });
    expect(await membership(userId)).toEqual(again);
  });

  it("leave someone who joined again after a lost year the 7 days of a renewal that fails", async () => {
    const { userId, lost } = await member("2028-04-05T12:00:00Z"),
      ends = new Date("2027-05-13T12:00:00Z"),
      late = new Date("2027-05-14T09:17:00Z");
    await run([lost]);
    expect((await membership(userId)).state).toBe("ended");
    const month = await books.charge("2027-04-13T12:00:00Z", { userId, until: ends.toISOString() });
    // Nothing they paid covers today any more, and the lost year still would.
    await db.premiumMembership.update({
      where: { userId },
      data: {
        state: "past_due",
        pastDueSince: ends,
        cancelAt: null,
        currentPeriodEnd: new Date("2027-06-13T12:00:00Z"),
      },
    });
    const waits = await membership(userId);
    await run([lost], { now: late });
    expect(await membership(userId)).toEqual(waits);
    // With that month given back, nothing they have was paid for but the lost year.
    await books.refund(month, "2027-05-14T08:00:00Z");
    await run([lost], { now: late });
    expect((await membership(userId)).state).toBe("ended");
  });

  it("end when what they paid for after a loss is lost too", async () => {
    const { userId, lost } = await member("2028-04-05T12:00:00Z");
    await run([lost]);
    const next = await books.charge("2027-04-13T12:00:00Z", { userId }),
      now = new Date("2027-04-20T09:17:00Z");
    await db.premiumMembership.update({
      where: { userId },
      data: { state: "active", cancelAt: null, currentPeriodEnd: new Date("2027-05-13T12:00:00Z") },
    });
    await payments(new Date("2027-04-14T09:17:00Z"));
    await run([lost, dispute(next, "lost", { cents: 999, openedAt: new Date("2027-04-19T12:00:00Z") })], { now });
    expect((await membership(userId)).state).toBe("ended");
  });

  it("wait for the person's row without holding the ledger", async () => {
    const { userId, lost } = await member();
    await sql.query("BEGIN");
    let going: Promise<unknown> | undefined;
    try {
      await sql.query(`SELECT id FROM "User" WHERE id = '${userId}' FOR UPDATE`);
      going = run([lost]);
      const waits = () =>
        db.$queryRaw<
          unknown[]
        >`SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      for (const end = Date.now() + 5000; !(await waits()).length; await Bun.sleep(5))
        if (Date.now() > end) throw new Error("nothing waits");
      expect(
        await db.$queryRaw<unknown[]>`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS free`,
      ).toEqual([{ free: true }]);
      expect((await db.moneyDispute.findFirstOrThrow()).state).toBe("lost");
    } finally {
      await sql.query("COMMIT");
    }
    await going;
    expect((await membership(userId)).state).toBe("ended");
  });
});

describe("an answer", () => {
  let clock: TestClock;
  beforeEach(() => {
    clock = new TestClock(NOW.toISOString());
  });
  const now = () => new Date(clock.epochMs());
  /** `listed` is what the provider has when it is asked about an answer from before. */
  const fight = (
    id: string,
    answer: Said = "done",
    { on = root, listed = [] as Awaited<ReturnType<Takings["disputes"]>> } = {},
  ) => asRequest(db, () => fightDispute(on, id, "They played it.", clock, says(listed, answer)));
  const claims = async () =>
    (await db.disputeFight.findMany({ orderBy: [{ at: "asc" }, { id: "asc" }] })).map(({ state }) => state);
  const giveBack = (id: string, answer: Said = "done", on = root) =>
    asRequest(db, () => giveDisputeBack(on, id, says([], answer)));
  /** The second yes, as the staff's transaction does it. `then` is what comes after it there. */
  const yes = (id: string, then?: () => void) =>
    asRequest(db, () =>
      inLedger(async tx => {
        await agreeToGiveBack(tx, id, NOW);
        then?.();
      }),
    );
  /** A sale with an open dispute. */
  async function opened() {
    const { sale } = await sold();
    await run([dispute(sale)]);
    return { sale, id: (await ours(sale)).id };
  }
  const BACK = { giveBack: true };

  it("to fight is claimed before the provider is asked, and is an answer once it has it", async () => {
    const { sale, id } = await opened(),
      before = await ours(sale),
      open = { listed: [dispute(sale)] };
    expect(await fight(id, "too-late")).toBe("too-late");
    const lostCall = { ...says([]), answer: () => Promise.reject(new Error("no answer")) };
    expect(await asRequest(db, () => fightDispute(root, id, "They played it.", clock, lostCall))).toBe("unsure");
    // The call can still be on its way for a minute. After that the provider says that it never had it.
    expect(await fight(id, "done", open)).toBe("sending");
    expect([await ours(sale), (await claims()).sort(), asked.length]).toEqual([before, ["too_late", "unsure"], 1]);
    clock.advance(60_000);
    expect(await fight(id, "done", open)).toBe("done");
    expect(await ours(sale)).toMatchObject({
      state: "answered",
      answer: "fight",
      answeredAt: now(),
      turn: 0,
      endedAt: null,
    });
    expect([(await claims()).sort(), asked]).toEqual([
      ["done", "never", "too_late"],
      Array(2).fill(["dp-" + sale, { fight: "They played it." }]),
    ]);
    // The same press again asks nobody, and the daily job never sends an answer to fight.
    expect(await fight(id)).toBe("over");
    await run([dispute(sale)]);
    expect([asked.length, await books.accounts()]).toEqual([2, BOOKS.open]);
  });

  it("to fight that nobody was sure of is the answer once the provider says it has one", async () => {
    // Its press died, or got no sure answer. Then the next press hears of it, or the daily job does.
    for (const dies of [true, false])
      for (const daily of [true, false]) {
        const { sale, id } = await opened(),
          at = now(),
          listed = [dispute(sale, "answered")];
        if (dies) await db.disputeFight.create({ data: { disputeId: id, at } });
        else await fight(id, "unsure");
        asked = [];
        clock.advance(60_000);
        if (daily) await run(listed);
        expect(await fight(id, "done", { listed })).toBe("over");
        expect([await ours(sale), asked]).toMatchObject([{ state: "answered", answer: "fight", answeredAt: at }, []]);
        expect((await db.disputeFight.findFirstOrThrow({ where: { disputeId: id } })).state).toBe("done");
      }
  });

  it("to fight that nobody was sure of is over, and shown, once the daily job hears what the bank decided", async () => {
    for (const state of ["won", "lost"] as const) {
      const { sale, id } = await opened(),
        at = now();
      await fight(id, "unsure");
      asked = [];
      clock.advance(60_000);
      await run([dispute(sale, state)]);
      expect(await ours(sale)).toMatchObject({ state, answer: "fight", answeredAt: at });
      expect((await db.disputeFight.findFirstOrThrow({ where: { disputeId: id } })).state).toBe("done");
      expect([await fight(id), asked]).toEqual(["over", []]);
    }
  });

  it("goes nowhere while the provider doesn't say what it has, or the bank has decided", async () => {
    const { sale, id } = await opened(),
      before = await ours(sale);
    await fight(id, "unsure");
    asked = [];
    clock.advance(60_000);
    for (const listed of [{ down: true } as const, [], [{ unread: true } as const]])
      expect(await fight(id, "done", { listed })).toBe("unknown");
    for (const state of ["won", "lost"] as const)
      expect(await fight(id, "done", { listed: [dispute(sale, state)] })).toBe("over");
    expect([await ours(sale), await claims(), asked]).toEqual([before, ["unsure"], []]);
  });

  it("to fight that the provider took, after the dispute ended here, says so and is logged", async () => {
    const one = await opened(),
      log = spyOn(console, "error").mockImplementation(() => {});
    let after: unknown;
    const slow: Takings = {
      ...says([]),
      answer: async () => {
        await run([dispute(one.sale, "won")]);
        after = await ours(one.sale);
        return "done";
      },
    };
    try {
      expect(await asRequest(db, () => fightDispute(root, one.id, "They played it.", clock, slow))).toBe("moved");
      expect(log.mock.calls.flat().join()).toContain(one.id);
    } finally {
      log.mockRestore();
    }
    expect(await ours(one.sale)).toEqual(after as Awaited<ReturnType<typeof ours>>);
  });

  it("to fight holds the dispute until the provider answers, so nobody else fights it or gives it back", async () => {
    const { sale, id } = await opened(),
      heard: unknown[] = [];
    const slow: Takings = {
      ...says([]),
      answer: async () => {
        heard.push(await fight(id), await yes(id).catch((error: DisputeOver) => error.sending));
        // The daily job can hear of it before the press does.
        await run([dispute(sale, "answered")]);
        return "done";
      },
    };
    expect(await asRequest(db, () => fightDispute(root, id, "They played it.", clock, slow))).toBe("done");
    expect([heard, asked, await claims()]).toEqual([["sending", true], [], ["done"]]);
    expect(await ours(sale)).toMatchObject({ state: "answered", answer: "fight", answeredAt: NOW });
  });

  it("to fight isn't sent while giving it back waits for a second yes, and `also` is kept with the claim or neither is", async () => {
    const { id } = await opened(),
      stop = () => Promise.reject(new Error("stopped"));
    await expect(asRequest(db, () => fightDispute(root, id, "They played it.", clock, says([]), stop))).rejects.toThrow(
      "stopped",
    );
    await db.staffAsk.create({
      data: {
        kind: GIVE_BACK_ASK,
        subjectKind: "dispute",
        subjectId: id,
        why: "They never opened it.",
        askedById: await books.person(),
        askedAt: NOW,
      },
    });
    expect([await fight(id), asked, await claims()]).toEqual(["asked", [], []]);
  });

  it("to give back asks nobody when the second code is wrong", async () => {
    const { sale, id } = await opened(),
      before = await ours(sale);
    await expect(
      yes(id, () => {
        throw new Error("wrong code");
      }),
    ).rejects.toThrow("wrong code");
    expect(await giveBack(id)).toBe("over");
    await run([dispute(sale)]);
    expect([await ours(sale), asked]).toEqual([before, []]);
  });

  it("to give back is asked again each day after a stop, or no sure answer, while the provider waits for it", async () => {
    const { sale, id } = await opened();
    await yes(id);
    const agreed = await ours(sale);
    // It stopped here.
    expect([agreed, asked]).toMatchObject([{ state: "answered", answer: "give_back", answeredAt: NOW }, []]);
    for (const answer of ["unsure", "too-late", "done"] as const)
      expect(await run([dispute(sale)], { answer })).toEqual(did({ waiting: 1 }));
    expect(asked).toEqual(Array(3).fill(["dp-" + sale, BACK]));
    expect(await run([dispute(sale, "answered")])).toEqual(did({}));
    expect([await ours(sale), await books.accounts(), asked.length]).toEqual([agreed, BOOKS.open, 3]);
    // Only the provider's word moves it.
    await run([dispute(sale, "lost")]);
    expect([await books.accounts(), await ours(sale)]).toMatchObject([
      BOOKS.lost,
      { state: "lost", answer: "give_back", answeredAt: NOW },
    ]);
  });

  it("to give back that never gets an answer shows the day as failed, and holds up no other dispute", async () => {
    const { sale, id } = await opened(),
      other = await sold();
    await yes(id);
    const silent = { ...says([dispute(sale), dispute(other.sale)]), answer: () => new Promise<never>(() => {}) };
    expect(await asRequest(db, () => runMoneyDay(root, clock, silent, 20))).toMatchObject({
      did: { disputes: did({ posted: 1, failed: 1 }) },
      failed: ["disputes"],
    });
  });

  it("to give back goes out once the yes is kept, and moves nothing by itself", async () => {
    const { sale, id } = await opened();
    await yes(id);
    for (const answer of ["unsure", "too-late", "done"] as const) expect(await giveBack(id, answer)).toBe(answer);
    expect([asked, await books.accounts()]).toEqual([Array(3).fill(["dp-" + sale, BACK]), BOOKS.open]);
    expect(await fight(id)).toBe("over");
  });

  it("is refused once it has ended or was answered, with nobody asked", async () => {
    const [ended, fought] = [await opened(), await opened()];
    await fight(fought.id);
    await run([dispute(ended.sale, "won")]);
    asked = [];
    for (const { id } of [ended, fought, { id: "no-such-dispute" }]) {
      expect(await yes(id).catch(error => error)).toBeInstanceOf(DisputeOver);
      expect(await asRequest(db, () => inLedger(tx => canGiveBack(tx, id))).catch(error => error)).toBeInstanceOf(
        DisputeOver,
      );
    }
    expect([
      await fight(ended.id),
      await giveBack(ended.id),
      await fight("no-such-dispute"),
      await giveBack("no-such-dispute"),
    ]).toEqual(["over", "over", "missing", "missing"]);
    expect(asked).toEqual([]);
  });

  it("goes nowhere while money is off", async () => {
    const { id } = await opened(),
      off = { auth: { production: true } } as never;
    expect([await fight(id, "done", { on: off }), await giveBack(id, "done", off), asked]).toEqual([
      "missing",
      "missing",
      [],
    ]);
  });

  it("is never asked for while the ledger is held", async () => {
    const { sale, id } = await opened(),
      free: unknown[] = [];
    const look = async () => {
      free.push(
        ...(await db.$queryRaw<
          unknown[]
        >`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS free`),
      );
    };
    await yes(id);
    await asRequest(db, () =>
      postDisputes(
        moneyDay(
          {
            ...says([]),
            disputes: async () => {
              await look();
              return [dispute(sale)];
            },
            answer: async () => {
              await look();
              return "done";
            },
          },
          NOW,
        ),
      ),
    );
    expect(free).toEqual([{ free: true }, { free: true }]);
  });
});
