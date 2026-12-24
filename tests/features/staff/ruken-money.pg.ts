import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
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
afterAll(async () => { await database?.stop(); });
beforeEach(async () => { await books.clear(); });

const open = async (at: string) => (await asRequest(db, () => rukenMoney(new TestClock(at)))).spans;
const post = (entry: LedgerEntry) => asRequest(db, () => inLedger(tx => postEntry(tx, entry)));
const adds = ({ back, later, makers, ruken, fees, costs }: MoneySpan) => back + later + makers + ruken + fees + costs;
const NOVEMBER = toMonth("2026-11"), DECEMBER = toMonth("2026-12");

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

it("is empty until someone pays", async () => { expect(await open("2026-12-12T18:00:00Z")).toEqual([]); });

it("adds up last month, this month and the year, to the cent", async () => {
  const maker = await twoMonths();
  await books.final("2026-11", [maker, 319]);
  const spans = await open("2026-12-12T18:00:00Z"), [november, december, year] = spans;
  expect(november).toMatchObject({ month: "2026-11", state: "final", finalOn: "1969-12-31", paidOn: "2026-12-15", percent: 30,
    in: 2497, memberships: 1998, extras: 499, sold: 1, back: 999, disputed: 0, later: 0, makers: 789, owed: 789, ruken: 547, fees: 103, costs: 59, paid: 0 });
  expect(december).toMatchObject({ month: "2026-12", state: "open", finalOn: null, paidOn: "2027-01-15", in: 999, back: 0, makers: 470, ruken: 470, fees: 59, costs: 0 });
  expect(year).toMatchObject({ from: "2026-01", to: "2026-12", in: 3496, makers: 1259, ruken: 1017, owed: 1259, paid: 0, still: 1259 });
  for (const span of spans) expect(adds(span)).toBe(span.in);

  // The same as the books say, account by account.
  const held = await books.accounts(), sum = (starts: string) => -Object.entries(held).filter(([account]) => account.startsWith(starts)).reduce((all, [, cents]) => all + cents, 0);
  expect(year).toMatchObject({ makers: sum("studios:") + sum("pool:premium:") + sum("maker:"), ruken: sum("platform:"), still: sum("studios:") + sum("pool:premium:") + sum("maker:") });
});

it("counts a payout as paid and not as money that came or went", async () => {
  const maker = await twoMonths();
  await books.final("2026-11", [maker, 319]);
  const before = await open("2026-12-20T18:00:00Z");
  await post({ key: "payout:one:start", period: DECEMBER, kind: "transfer", lines: [[`maker:${maker}:payable`, 319n], ["payouts:sending", -319n]] });
  await post({ key: "payout:one:sent", period: DECEMBER, kind: "transfer", lines: [["payouts:sending", 319n], ["coinflow:held", -319n]] });
  await post({ key: "payout:one:cost", period: DECEMBER, kind: "payout_cost", lines: [["platform:costs", 25n], ["coinflow:held", -25n]] });
  // Ruken's own is no maker's.
  await post({ key: "payout:own:start", period: DECEMBER, kind: "transfer", lines: [["platform:drawn", 100n], ["payouts:sending", -100n]] });
  await post({ key: "payout:own:sent", period: DECEMBER, kind: "transfer", lines: [["payouts:sending", 100n], ["coinflow:held", -100n]] });
  const [november, december, year] = await open("2026-12-20T18:00:00Z");
  expect(november).toEqual(before[0]!);
  expect(december).toMatchObject({ in: 999, makers: 470, ruken: 445, fees: 59, costs: 25, paid: 319 });
  expect(year).toMatchObject({ makers: 1259, owed: 1259, paid: 319, still: 940 });
  for (const span of [december!, year!]) expect(adds(span)).toBe(span.in);
});

it("says what is in dispute in the month it began, until it is decided", async () => {
  await twoMonths();
  await post({ key: "dispute:one:opened", period: NOVEMBER, kind: "chargeback", lines: [["bank:disputed", 499n], ["coinflow:held", -499n]] });
  const said = async () => (await open("2026-12-12T18:00:00Z")).map(({ disputed, in: paid }) => [disputed, paid]);
  expect(await said()).toEqual([[499, 2497], [0, 999], [499, 3496]]);
  await post({ key: "dispute:one:won", period: DECEMBER, kind: "chargeback", lines: [["coinflow:held", 499n], ["bank:disputed", -499n]] });
  expect(await said()).toEqual([[0, 2497], [0, 999], [0, 3496]]);
  for (const span of await open("2026-12-12T18:00:00Z")) expect(adds(span)).toBe(span.in);
});

it("says when a month is paid only while that is so", async () => {
  await twoMonths();
  const paidOn = async (at: string) => (await open(at)).flatMap(span => "month" in span ? [span.paidOn] : []);
  expect(await paidOn("2026-12-15T18:00:00Z")).toEqual(["2026-12-15", "2027-01-15"]);
  expect(await paidOn("2026-12-16T18:00:00Z")).toEqual([null, "2027-01-15"]);
  const run = { kind: "makers" as const, period: "2026-11", askId: "november", count: 1, totalCents: 319n, listHash: "h", startsOn: new Date("2026-12-17"), createdById: "staff", createdAt: new Date("2026-12-16T12:00:00Z") };
  const { id } = await db.payRun.create({ data: run });
  // One person has asked for it, and nobody has agreed.
  expect(await paidOn("2026-12-16T18:00:00Z")).toEqual([null, "2027-01-15"]);
  await db.payRun.update({ where: { id }, data: { state: "approved", approvedAt: new Date("2026-12-16T13:00:00Z") } });
  expect(await paidOn("2026-12-20T18:00:00Z")).toEqual(["2026-12-17", "2027-01-15"]);
});

it("in January shows December beside a year that has only just begun", async () => {
  await twoMonths();
  const [december, january, year] = await open("2027-01-04T18:00:00Z");
  expect([december, january]).toMatchObject([{ month: "2026-12", in: 999 }, { month: "2027-01", state: "open", in: 0 }]);
  // Makers are still owed for last year.
  expect(year).toMatchObject({ from: "2027-01", to: "2027-01", in: 0, makers: 0, paid: 0, owed: 1259, still: 1259 });
});
