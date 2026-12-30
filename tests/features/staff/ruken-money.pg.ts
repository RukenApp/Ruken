import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import type { ProviderDispute } from "../../../src/features/money/ports.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { addFix } from "../../../src/features/money/store/fixes.ts";
import { postPayments, postRefunds, releaseLater } from "../../../src/features/money/store/incoming.ts";
import { inLedger, postEntry, type LedgerEntry } from "../../../src/features/money/store/ledger.ts";
import { rukenMoney } from "../../../src/features/staff/staff.ts";
import type { MoneySpan } from "../../../src/features/staff/rooms/money.browser.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Ruken's money, against the books it is added up from.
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

const open = async (at: string) => (await asRequest(db, () => rukenMoney(new TestClock(at)))).spans;
const post = (entry: LedgerEntry) => asRequest(db, () => inLedger(tx => postEntry(tx, entry)));
/** Everything the money that came in, or came back from a dispute, can be. */
const adds = ({ back, turned, aside, split, freed, makers, ruken, fees, costs, again, fixed }: MoneySpan) =>
  back - turned + aside - split - freed + makers + ruken + fees + costs + again + fixed;
const NOVEMBER = toMonth("2026-11"),
  DECEMBER = toMonth("2026-12");

/** An extra and two memberships in November, one of them given back, and a membership in December. The provider keeps $0.44 of an extra and $0.59 of a membership. */
async function twoMonths() {
  const maker = await books.person();
  await books.sale(await books.game(maker), maker, "2026-11-06T12:00:00Z");
  await books.charge("2026-11-07T12:00:00Z");
  const back = await books.charge("2026-11-08T12:00:00Z");
  await books.refund(back, "2026-11-20T12:00:00Z");
  await books.charge("2026-12-05T12:00:00Z");
  const day = moneyDay(takingsSaying(), new Date("2026-12-06T12:00:00Z"));
  await asRequest(db, () => postPayments(day));
  await asRequest(db, () => postRefunds(day));
  return maker;
}

it("is empty until someone pays", async () => {
  expect(await open("2026-12-12T18:00:00Z")).toEqual([]);
});

it("adds up last month, this month and the year, to the cent", async () => {
  const maker = await twoMonths();
  await books.final("2026-11", [maker, 319]);
  const spans = await open("2026-12-12T18:00:00Z"),
    [november, december, year] = spans;
  expect(november).toMatchObject({
    month: "2026-11",
    state: "final",
    finalOn: "1969-12-31",
    paidOn: "2026-12-15",
    percent: 30,
    in: 2497,
    memberships: 1998,
    extras: 499,
    sold: 1,
    back: 999,
    disputed: 0,
    earlier: 0,
    aside: 0,
    makers: 789,
    owed: 789,
    ruken: 547,
    fees: 103,
    costs: 59,
    paid: 0,
  });
  expect(december).toMatchObject({
    month: "2026-12",
    state: "open",
    finalOn: null,
    paidOn: "2027-01-15",
    in: 999,
    back: 0,
    makers: 470,
    ruken: 470,
    fees: 59,
    costs: 0,
  });
  expect(year).toMatchObject({
    from: "2026-01",
    to: "2026-12",
    in: 3496,
    makers: 1259,
    ruken: 1017,
    owed: 1259,
    paid: 0,
    still: 1259,
  });
  for (const span of spans) expect(adds(span)).toBe(span.in);

  // The same as the books say, account by account.
  const held = await books.accounts(),
    sum = (starts: string) =>
      -Object.entries(held)
        .filter(([account]) => account.startsWith(starts))
        .reduce((all, [, cents]) => all + cents, 0);
  expect(year).toMatchObject({
    makers: sum("studios:") + sum("pool:premium:") + sum("maker:"),
    ruken: sum("platform:"),
    still: sum("studios:") + sum("pool:premium:") + sum("maker:"),
  });
});

it("adds up with disputes, longer payments, a second time given back and fixes, account by account", async () => {
  const maker = await books.person(),
    game = await books.game(maker),
    at = new Date("2026-12-06T12:00:00Z"),
    year = "2027-11-08T12:00:00Z";
  const sold = await books.sale(game, maker, "2026-11-06T12:00:00Z"),
    twice = await books.charge("2026-11-07T12:00:00Z");
  await books.charge("2026-11-07T13:00:00Z");
  // One whose last day has passed by now, one that was given back before its own, and one that still waits.
  await books.charge("2026-10-02T12:00:00Z", { until: "2026-12-03T12:00:00Z", cents: 1998 });
  const freed = await books.charge("2026-11-09T12:00:00Z", { until: year, cents: 10_788 });
  await books.charge("2026-11-10T12:00:00Z", { until: year, cents: 10_788 });
  await books.refund(twice, "2026-11-20T12:00:00Z");
  await books.refund(freed, "2026-12-02T12:00:00Z");
  const dispute = (id: string, cents: number, state: ProviderDispute["state"]): ProviderDispute => ({
    id,
    paymentId: "pay-" + id,
    cents,
    feeCents: 1500,
    reason: "fraud",
    openedAt: new Date("2026-11-25T12:00:00Z"),
    respondBy: new Date("2026-12-20T12:00:00Z"),
    state,
  });
  for (const state of ["lost", "won"] as const) {
    const day = moneyDay(
      {
        ...takingsSaying({
          ["pay-" + sold]: { feeCents: 44, taxCents: 30, refundFeeCents: 0 },
          ["pay-" + freed]: { feeCents: 343, taxCents: 0, refundFeeCents: 10 },
        }),
        disputes: async () => [dispute(sold, 499, state), dispute(twice, 999, "lost")],
      },
      at,
    );
    for (const step of [postPayments, postRefunds, postDisputes, releaseLater])
      expect((await asRequest(db, () => step(day))).odd).toEqual([]);
  }
  await asRequest(db, () =>
    inLedger(async tx => {
      await addFix(tx, "maker", { cents: 500, makerUserId: maker, about: NOVEMBER, says: "A sale was missing." }, at);
      await addFix(tx, "books", { cents: 25 }, at);
    }),
  );
  await post({
    key: "payout:one:start",
    period: DECEMBER,
    kind: "transfer",
    lines: [
      [`maker:${maker}:payable`, 100n],
      ["payouts:sending", -100n],
    ],
  });
  await post({
    key: "payout:one:cost",
    period: DECEMBER,
    kind: "payout_cost",
    lines: [
      ["platform:costs", 25n],
      ["coinflow:held", -25n],
    ],
  });

  const spans = await open("2026-12-12T18:00:00Z"),
    [november, december, all] = spans;
  for (const span of spans) expect(adds(span)).toBe(span.in);
  expect(november).toMatchObject({
    in: 24_073,
    back: 999,
    turned: 0,
    aside: 20_890,
    split: 0,
    freed: 0,
    again: 0,
    fixed: 0,
  });
  expect(december).toMatchObject({
    in: 0,
    back: 499 + 10_788,
    turned: 499,
    aside: 0,
    split: 1910,
    freed: 10_445,
    again: 999,
    fixed: -25,
    paid: 100,
  });
  // Its costs are the card fees of the two refunds, and the provider's own for a refund, two disputes and a payout.
  expect(all).toMatchObject({
    in: 26_071,
    back: 12_286,
    turned: 499,
    aside: 22_800,
    split: 1910,
    freed: 10_445,
    again: 999,
    fixed: -25,
    costs: 59 + 343 + 10 + 3000 + 25,
  });

  const held = await books.accounts(),
    sum = (...starts: string[]) =>
      Object.entries(held)
        .filter(([account]) => starts.some(one => account.startsWith(one)))
        .reduce((cents, [, more]) => cents + more, 0);
  const year2026 = all as Extract<MoneySpan, { still: number }>,
    taxOwed = -sum("tax:owed"),
    owed = -sum("studios:", "pool:premium:", "maker:", "held:");
  expect([year2026.makers - year2026.paid, year2026.still]).toEqual([owed, owed]);
  expect(year2026.ruken).toBe(-sum("platform:"));
  expect(year2026.aside - year2026.split - year2026.freed).toBe(-sum("membership:later"));
  // What is left at the provider is what came in, less all that it kept or gave back.
  expect(sum("coinflow:held", "bank:disputed")).toBe(
    year2026.in +
      year2026.turned -
      year2026.back -
      (year2026.fees - taxOwed) -
      year2026.costs -
      year2026.again -
      year2026.fixed,
  );
});

it("counts money that is held as owed and never as paid", async () => {
  const maker = await twoMonths();
  await books.final("2026-11", [maker, 319]);
  const [, before] = await open("2026-12-20T18:00:00Z");
  for (const [id, kind] of [
    ["one", "correction"],
    ["two", "transfer"],
  ] as const) {
    await post({
      key: `hold:${id}`,
      period: DECEMBER,
      kind,
      lines: [
        [`maker:${maker}:payable`, 100n],
        [`held:${id}`, -100n],
      ],
    });
    expect((await open("2026-12-20T18:00:00Z"))[1], kind).toEqual(before!);
  }
});

it("pays what goes on to the next month's pool with that month, and has no payday for nothing", async () => {
  await books.charge("2026-11-07T12:00:00Z");
  await books.charge("2026-12-05T12:00:00Z");
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date("2026-12-06T12:00:00Z"))));
  await post({
    key: "carry:2026-11",
    period: NOVEMBER,
    kind: "pool_carry",
    lines: [
      ["pool:premium:2026-11", 470n],
      ["pool:premium:2026-12", -470n],
    ],
  });
  const [november, december, year] = await open("2026-12-12T18:00:00Z");
  expect(november).toMatchObject({ makers: 470, onward: 470, brought: 0, owed: 0, paidOn: null });
  expect(december).toMatchObject({ makers: 470, onward: 0, brought: 470, owed: 940, paidOn: "2027-01-15" });
  expect(year).toMatchObject({ makers: 940, owed: 940, still: 940 });
});

it("counts a payout as paid and not as money that came or went", async () => {
  const maker = await twoMonths();
  await books.final("2026-11", [maker, 319]);
  const before = await open("2026-12-20T18:00:00Z");
  await post({
    key: "payout:one:start",
    period: DECEMBER,
    kind: "transfer",
    lines: [
      [`maker:${maker}:payable`, 319n],
      ["payouts:sending", -319n],
    ],
  });
  await post({
    key: "payout:one:sent",
    period: DECEMBER,
    kind: "transfer",
    lines: [
      ["payouts:sending", 319n],
      ["coinflow:held", -319n],
    ],
  });
  await post({
    key: "payout:one:cost",
    period: DECEMBER,
    kind: "payout_cost",
    lines: [
      ["platform:costs", 25n],
      ["coinflow:held", -25n],
    ],
  });
  // Ruken's own is no maker's.
  await post({
    key: "payout:own:start",
    period: DECEMBER,
    kind: "transfer",
    lines: [
      ["platform:drawn", 100n],
      ["payouts:sending", -100n],
    ],
  });
  await post({
    key: "payout:own:sent",
    period: DECEMBER,
    kind: "transfer",
    lines: [
      ["payouts:sending", 100n],
      ["coinflow:held", -100n],
    ],
  });
  const [november, december, year] = await open("2026-12-20T18:00:00Z");
  expect(november).toEqual(before[0]!);
  expect(december).toMatchObject({ in: 999, makers: 470, ruken: 445, fees: 59, costs: 25, paid: 319 });
  expect(year).toMatchObject({ makers: 1259, owed: 1259, paid: 319, still: 940 });
  for (const span of [december!, year!]) expect(adds(span)).toBe(span.in);
});

it("says what is in dispute in the month it began, until it is decided", async () => {
  await twoMonths();
  await post({
    key: "dispute:one:opened",
    period: NOVEMBER,
    kind: "chargeback",
    lines: [
      ["bank:disputed", 499n],
      ["coinflow:held", -499n],
    ],
  });
  const said = async (at = "2026-12-12T18:00:00Z") =>
    (await open(at)).map(({ disputed, earlier, in: paid }) => [disputed, earlier, paid]);
  expect(await said()).toEqual([
    [499, 0, 2497],
    [0, 499, 999],
    [499, 0, 3496],
  ]);
  // Next year it is still somewhere.
  expect(await said("2027-01-04T18:00:00Z")).toEqual([
    [0, 499, 999],
    [0, 499, 0],
    [0, 499, 0],
  ]);
  await post({
    key: "dispute:one:won",
    period: DECEMBER,
    kind: "chargeback",
    lines: [
      ["coinflow:held", 499n],
      ["bank:disputed", -499n],
    ],
  });
  expect(await said()).toEqual([
    [0, 0, 2497],
    [0, 0, 999],
    [0, 0, 3496],
  ]);
  for (const span of await open("2026-12-12T18:00:00Z")) expect(adds(span)).toBe(span.in);
});

it("says when a month is paid only while that is so", async () => {
  await twoMonths();
  const paidOn = async (at: string) => (await open(at)).flatMap(span => ("month" in span ? [span.paidOn] : []));
  expect(await paidOn("2026-12-15T18:00:00Z")).toEqual(["2026-12-15", "2027-01-15"]);
  expect(await paidOn("2026-12-16T18:00:00Z")).toEqual([null, "2027-01-15"]);
  const run = {
    kind: "makers" as const,
    period: "2026-11",
    askId: "november",
    count: 1,
    totalCents: 319n,
    listHash: "h",
    startsOn: new Date("2026-12-17"),
    createdById: "staff",
    createdAt: new Date("2026-12-16T12:00:00Z"),
  };
  const { id } = await db.payRun.create({ data: run });
  // One person has asked for it, and nobody has agreed.
  expect(await paidOn("2026-12-16T18:00:00Z")).toEqual([null, "2027-01-15"]);
  await db.payRun.update({ where: { id }, data: { state: "approved", approvedAt: new Date("2026-12-16T13:00:00Z") } });
  expect(await paidOn("2026-12-20T18:00:00Z")).toEqual(["2026-12-17", "2027-01-15"]);
});

it("in January shows December beside a year that has only just begun", async () => {
  await twoMonths();
  const [december, january, year] = await open("2027-01-04T18:00:00Z");
  expect([december, january]).toMatchObject([
    { month: "2026-12", in: 999 },
    { month: "2027-01", state: "open", in: 0 },
  ]);
  // Makers are still owed for last year.
  expect(year).toMatchObject({ from: "2027-01", to: "2027-01", in: 0, makers: 0, paid: 0, owed: 1259, still: 1259 });
});
