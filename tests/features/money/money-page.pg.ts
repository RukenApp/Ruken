import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";
import { moneyId, seedMoney } from "../../../scripts/seed-money.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import { addMonths, toMonth } from "../../../src/features/money/calendar.ts";
import type { MoneyPage } from "../../../src/features/money/month.ts";
import { inLedger, openMonth, postEntry } from "../../../src/features/money/store/ledger.ts";
import { fansOf } from "../../../src/features/money/store/fans.ts";
import { answerShares, askForShares } from "../../../src/features/money/store/shares.ts";
import {
  moneyOpens,
  moneyPage,
  moneyRow,
  nextPay,
  sharesWaiting,
  StatementChanged,
  statementPage,
} from "../../../src/features/money/store/statements.ts";
import { load } from "../../../src/routes/studio/money/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { aStatement } from "../../support/statement.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What Money shows, on the seed's books: August and September are final, October is closed, and there is someone for each state a pay
// can be in. Every amount was worked out apart from the code. The tests that change something are last.

let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  // These statements use the original split before Lantern set up a creator pool.
  await seed(db as unknown as PrismaClient, false, undefined, seedMoney);
}, 120_000);
afterAll(async () => {
  await database?.stop();
});

/** Before October's statements are due, and its payday is still ahead. The 15th of November 2026 is a Sunday. September's payday was stopped, so whoever it didn't reach is told that it is late. */
const EARLY = "2026-11-09T18:00:00Z";
const GATES = { on: true, open: true };
const see = (code: string, at = EARLY, gates = GATES) =>
  asRequest(db, () => moneyPage(moneyId(code), gates, new TestClock(at)));
async function page(code: string, at = EARLY): Promise<MoneyPage> {
  const seen = await see(code, at);
  if (!seen) throw new Error("Money doesn't open for " + code);
  return seen;
}
const pay = async (code: string, at = EARLY) => (await page(code, at)).pay!;
const row = (code: string, at = EARLY) => asRequest(db, () => moneyRow(moneyId(code), true, new TestClock(at)));
const shared = (code: string, on: boolean) =>
  asRequest(db, () => sharesWaiting(moneyId(code), { on, open: true }, new TestClock(EARLY)));
const next = (code: string) => asRequest(db, () => nextPay(moneyId(code), new TestClock(EARLY)));
/** What a studio's page says of the pay of each who shares it, by their name. */
const waitsIn = ({ shares, waits }: MoneyPage["studios"][number]) =>
  Object.fromEntries(shares!.people.map(({ name }, at) => [name, waits[at]]));
/** One studio's statement, as someone else may read it too. */
async function statement(maker: string, period: string, code = maker, at = EARLY) {
  const { id } = await db.statement.findFirstOrThrow({
    where: { makerUserId: moneyId(maker), period },
    select: { id: true },
  });
  return asRequest(db, () => statementPage(id, moneyId(code), new TestClock(at)));
}
const [SEPTEMBER, OCTOBER, NOVEMBER] = [toMonth("2026-09"), toMonth("2026-10"), toMonth("2026-11")];

describe("what a maker and whoever shares with them see", () => {
  it("shows the maker what comes and when, what each open month made so far, and every statement", async () => {
    const { studios, pay, asks, late, paused, under18, leastCents } = await page("lantern");
    expect({ asks, late, paused, under18, leastCents }).toEqual({
      asks: [],
      late: null,
      paused: false,
      under18: false,
      leastCents: 2500,
    });
    expect(pay).toEqual({
      state: "ready",
      cents: 8225,
      way: { kind: "bank", last4: "6789" },
      coming: "2026-11-16",
      overdue: true,
      days: { next: "2026-11-16", after: "2026-12-15" },
      last: null,
      refusedOn: null,
      onlyWay: true,
      unchecked: false,
      fixTax: false,
      taxDone: true,
      held: [
        {
          id: moneyId("holdcomet"),
          cents: 271,
          says: "plays",
          ask: {
            statement: studios[0]!.statements.find(({ month }) => month === SEPTEMBER)!.id,
            mayAsk: true,
            questions: [],
          },
        },
      ],
      fake: [],
    });
    expect(studios).toHaveLength(1);
    // October's three Lantern oils and three Comet trails, 658 and 1,338 each, and 235 from the fan who stayed.
    expect(studios[0]).toMatchObject({
      name: "Test Lantern Workshop",
      yours: true,
      year: { cents: 14_160, upTo: SEPTEMBER },
      open: [
        { month: NOVEMBER, cents: 0, final: "2026-12-10" },
        { month: OCTOBER, cents: 6223, final: "2026-11-10" },
      ],
      statements: [
        { month: SEPTEMBER, cents: 6684, mine: "part", paidOn: null },
        { month: "2026-08", cents: 7476, mine: "final", paidOn: null },
      ],
      shares: {
        yours: true,
        people: [
          { name: "Test Lantern Workshop", you: true, percent: 60, next: 60 },
          { name: "Test Wilhelmina Vandenberghe-Okonkwo-Lee", you: false, percent: 40, next: 40 },
        ],
        from: null,
        ask: null,
        ended: false,
      },
      waits: [null, null],
    });
  });

  it("shows someone who shares it the same studio and their own pay", async () => {
    const { studios, pay } = await page("wilhelmina"),
      [lantern] = (await page("lantern")).studios;
    expect(studios.map(({ name, yours }) => [name, yours])).toEqual([["Test Lantern Workshop", false]]);
    expect([studios[0]!.open, studios[0]!.year, studios[0]!.statements]).toEqual([
      lantern!.open,
      lantern!.year,
      lantern!.statements,
    ]);
    expect([pay!.cents, pay!.way, pay!.held.map(({ cents }) => cents)]).toEqual([
      5483,
      { kind: "usdc", last4: "a1b2" },
      [181],
    ]);
  });

  it("answers the same amount, day and way for the next pay as the page, and none to whoever gets none", async () => {
    expect([
      await next("lantern"),
      await next("wilhelmina"),
      await next("harbor"),
      await next("ines"),
      await next("acorn"),
      await next("pebble"),
    ]).toEqual([
      { cents: 8225, on: "2026-11-16", way: { kind: "bank", last4: "6789" } },
      { cents: 5483, on: "2026-11-16", way: { kind: "usdc", last4: "a1b2" } },
      null,
      null,
      null,
      null,
    ]);
  });

  it("says what stands in the way of each of them, and names a day only to who is paid on it", async () => {
    const codes = {
      lantern: "ready",
      kite: "in-flight",
      harbor: "no-way",
      acorn: "owes",
      pebble: "nothing",
      ansel: "bank-no",
      bartholomew: "confirm",
      cleo: "checking",
      dorian: "check-no",
      esme: "tax",
      florian: "next-time",
      greta: "suspended",
      hugo: "under-18",
      ines: "small",
    };
    for (const [code, state] of Object.entries(codes)) {
      const own = await pay(code);
      expect([code, own.state, own.coming, own.overdue]).toEqual([
        code,
        state,
        state === "ready" ? "2026-11-16" : null,
        state === "ready",
      ]);
    }
    expect(await pay("acorn")).toMatchObject({ cents: -362 });
    // Nothing was ever sent on it, so the day it was refused counts.
    expect(await pay("ansel")).toMatchObject({ refusedOn: "2026-09-25", way: { last4: "2020" } });
    expect(await page("hugo")).toMatchObject({ under18: true, pay: { days: null } });
    expect((await page("kite")).studios[0]!.statements.map(({ mine }) => mine)).toEqual(["waits", "waits"]);
  });

  it("tells the others in a split one of two words, and never the reason or an amount", async () => {
    const {
      studios: [harbor],
    } = await page("harbor");
    // The terminal's shares wait for the same, and for nothing while nobody can be paid.
    expect((await shared("harbor", true)).studios.map(({ waits }) => waits)).toEqual([harbor!.waits]);
    expect((await shared("harbor", false)).studios.map(({ waits }) => waits)).toEqual([[]]);
    expect(waitsIn(harbor!)).toEqual({
      "Test Harbor Collective": null,
      "Test Ansel": "waits",
      "Test Bartholomew Featherstonehaugh-Quinn": "waits",
      "Test Cleo": "waits",
      "Test Dorian": "waits",
      "Test Esme": "waits",
      "Test Florian": null,
      "Test Greta": "waits",
      "Test Hugo": "waits",
      "Test Ines": null,
    });
    const { pay, ...seen } = await page("ines");
    expect(pay!.state).toBe("small");
    expect(seen.studios[0]!.shares!.people.find(({ name }) => name === "Test Harbor Collective")).toEqual({
      name: "Test Harbor Collective",
      you: false,
      percent: 20,
      next: 20,
      asked: null,
    });
    expect(waitsIn(seen.studios[0]!)["Test Harbor Collective"]).toBe("no-way");
    // What is in the page is all a sharer can find out: no state, nobody's id, and nothing of where anyone is paid.
    const all = JSON.stringify(seen);
    for (const word of ["suspended", "under-18", "bank-no", "confirm", "check", "tax", "refused", "last4", "adultOn"])
      expect(all).not.toContain(word);
    for (const code of ["harbor", "ansel", "greta", "hugo"]) expect(all).not.toContain(moneyId(code));
  });
});

it("tells a maker how many fans they brought and what those made, and whoever shares with them nothing of it", async () => {
  const at = (day: string) => asRequest(db, () => fansOf(moneyId("lantern"), new TestClock(day + "T18:00:00Z")));
  // Two paid in August, on the 3rd and the 20th. September took back what the second one's payment had brought.
  const fans = {
    studio: "Test Lantern Workshop",
    handle: "test-money-lantern",
    count: 2,
    months: [
      { month: SEPTEMBER, cents: 0 },
      { month: toMonth("2026-08"), cents: 470 },
    ],
    ends: "2027-08-03",
    ended: 0,
  };
  expect(await at("2026-11-09")).toEqual(fans);
  expect(await at("2027-08-03")).toEqual({ ...fans, ends: "2027-08-20", ended: 1 });
  const url = new URL("https://test.ruken.invalid/studio/money"),
    opened = (code: string) =>
      asRequest(db, async () =>
        load({
          url,
          request: new Request(url),
          setHeaders: () => {},
          depends: () => {},
          locals: {
            viewer: { userId: moneyId(code), sessionId: "session" },
            held: null,
            root: { auth: { production: false } },
          },
        } as never),
      );
  expect(await opened("lantern")).toMatchObject({
    page: { studios: [{ yours: true }] },
    fans: { count: 2, handle: "test-money-lantern" },
  });
  expect(await opened("wilhelmina")).toMatchObject({ page: { studios: [{ yours: false }] }, fans: null });
});

describe("one statement", () => {
  it("adds up, line by line and person by person, and says where only the reader's own part goes", async () => {
    const mine = (await statement("lantern", SEPTEMBER))!,
      theirs = (await statement("lantern", SEPTEMBER, "wilhelmina"))!;
    expect(mine).toMatchObject({
      month: SEPTEMBER,
      studio: "Test Lantern Workshop",
      finalOn: "2026-10-10",
      paid: null,
      coming: "2026-11-16",
      overdue: true,
      cents: 6684,
      fake: 0,
    });
    expect(mine.lines.map(({ percents }) => percents)).toEqual(
      mine.lines.map(({ key }) => (key.startsWith("ruken:") ? [30] : undefined)),
    );
    expect(mine.lines.map(({ key }) => key.split(":")[0])).toEqual([
      "sales",
      "fees",
      "ruken",
      "sales",
      "fees",
      "ruken",
      "pool",
      "pool",
      "fans",
      "fan-back",
    ]);
    // Each line of a game has the game's name as it is today.
    const names = new Map(
      (await db.game.findMany({ where: { makerUserId: moneyId("lantern") }, select: { id: true, name: true } })).map(
        ({ id, name }) => [id, name],
      ),
    );
    expect(mine.lines.map(({ game }) => game)).toEqual(mine.lines.map(({ gameId }) => gameId && names.get(gameId)));
    expect(
      mine.lines
        .filter(({ sales }) => sales)
        .map(({ sales, cents }) => [sales, cents])
        .sort(),
    ).toEqual([
      [3, 2997],
      [3, 5997],
    ]);
    expect(mine.lines.reduce((all, { cents }) => all + cents, 0)).toBe(6684);
    expect(mine.people).toEqual([
      {
        key: expect.stringMatching(/^person:[01]$/),
        name: "Test Lantern Workshop",
        you: true,
        percent: 60,
        cents: 4010,
        way: { kind: "bank", last4: "6789" },
        mine: "part",
        waits: null,
      },
      {
        key: expect.stringMatching(/^person:[01]$/),
        name: "Test Wilhelmina Vandenberghe-Okonkwo-Lee",
        you: false,
        percent: 40,
        cents: 2674,
        way: null,
        mine: null,
        waits: null,
      },
    ]);
    expect(theirs).toEqual({
      ...mine,
      people: mine.people.map((one, i) => ({
        ...one,
        you: i === 1,
        way: i === 1 ? { kind: "usdc", last4: "a1b2" } : null,
        mine: i === 1 ? "part" : null,
      })),
    });
  });

  it("is there for its maker and who it was shared out to, and for nobody else", async () => {
    for (const code of ["kite", "pebble", "harbor"]) expect(await statement("lantern", SEPTEMBER, code)).toBeNull();
    expect(
      await asRequest(db, () => statementPage("a".repeat(24), moneyId("lantern"), new TestClock(EARLY))),
    ).toBeNull();
  });

  it("tells a sharer one of two words about the others, and no id, reason or way of theirs", async () => {
    const seen = (await statement("harbor", SEPTEMBER, "hugo"))!,
      all = JSON.stringify(seen);
    // Hugo is under 18, so no day is named.
    expect([seen.coming, seen.paid, seen.people.find(({ you }) => you)]).toMatchObject([
      null,
      null,
      { name: "Test Hugo", way: null, mine: "waits", waits: null },
    ]);
    expect(
      Object.fromEntries(seen.people.filter(({ you }) => !you).map(({ name, waits }) => [name, waits])),
    ).toMatchObject({
      "Test Harbor Collective": "no-way",
      "Test Greta": "waits",
      "Test Florian": null,
      "Test Ines": null,
    });
    for (const word of ["suspended", "under-18", "bank-no", "confirm", "checking", "refused", "last4"])
      expect(all).not.toContain(word);
    for (const code of ["harbor", "ansel", "greta", "ines"]) expect(all).not.toContain(moneyId(code));
  });

  it("says why staff put something right, and names no day for a month below zero", async () => {
    expect(await statement("acorn", SEPTEMBER)).toMatchObject({
      cents: -1000,
      coming: null,
      overdue: false,
      paid: null,
      lines: [{ cents: -1000, says: "We paid you for a sale in August that was only a test.", aboutPeriod: "2026-08" }],
      people: [{ you: true, percent: 100, cents: -1000, way: null, mine: null, waits: null }],
    });
  });

  it("promises no day once a later month is late", async () => {
    const late = (await statement("lantern", SEPTEMBER, "lantern", "2026-11-12T18:00:00Z"))!;
    expect([late.coming, late.people[0]!.way, late.people[0]!.mine]).toEqual([null, null, "part"]);
  });
});

it("promises no day once a statement is late, or while payday is paused", async () => {
  const late = await page("lantern", "2026-11-12T18:00:00Z");
  // One line at a time: the late statement says why the pay waits.
  expect([late.late, late.pay!.state, late.pay!.coming, late.pay!.overdue, late.studios[0]!.open[1]!.final]).toEqual([
    OCTOBER,
    "ready",
    null,
    false,
    null,
  ]);
  // No later month can go final before that one, so the payday after it isn't promised either.
  expect(await page("lantern", "2026-12-24T18:00:00Z")).toMatchObject({ late: OCTOBER, pay: { coming: null } });
  expect(await page("florian", "2026-11-12T18:00:00Z")).toMatchObject({
    late: OCTOBER,
    pay: { state: "next-time", days: { next: "2026-11-16", after: null } },
  });
  // Nothing of theirs is in October, so nothing of theirs is late.
  expect((await page("pebble", "2026-11-12T18:00:00Z")).late).toBeNull();
  await db.staffSwitch.create({
    data: { name: "payouts", off: true, why: "A test.", byId: "seed-staff-owner", at: new Date(EARLY) },
  });
  expect(await page("lantern")).toMatchObject({
    paused: true,
    pay: { coming: null, overdue: false, cents: 8225, days: { after: null } },
  });
  expect(await next("lantern")).toBeNull();
  await db.staffSwitch.delete({ where: { name: "payouts" } });
});

it("opens for its shares while nobody can be paid, and then says nothing of a pay, a day or a pause", async () => {
  const off = (code: string, open = true) =>
    asRequest(db, () => moneyPage(moneyId(code), { on: false, open }, new TestClock("2026-11-12T18:00:00Z")));
  expect(await off("lantern")).toMatchObject({
    late: null,
    paused: false,
    pay: { state: "off", coming: null },
    studios: [{ yours: true, shares: { people: [{ percent: 60 }, { percent: 40 }] } }],
  });
  expect(await off("wilhelmina")).toMatchObject({ pay: { state: "off" }, studios: [{ yours: false }] });
  // Its public page is there only once the gate for shares is open.
  expect((await off("lantern", false))!.studios[0]!.shares!.page).toBeNull();
});

it("gives the Studio's home one line, and none to someone Money doesn't open for", async () => {
  expect([await row("lantern", "2026-10-20T18:00:00Z"), await row("lantern"), await row("pebble")]).toEqual([
    { asked: false, soFar: { month: OCTOBER, cents: 6223 } },
    { asked: false, soFar: { month: NOVEMBER, cents: 0 } },
    { asked: true, soFar: null },
  ]);
  await db.user.create({ data: { id: "money-nobody", name: "Nobody", email: "nobody@test.ruken.invalid" } });
  const nobody = () =>
    asRequest(db, () =>
      Promise.all([
        moneyRow("money-nobody", true, new TestClock(EARLY)),
        moneyPage("money-nobody", GATES, new TestClock(EARLY)),
      ]),
    );
  expect(await nobody()).toEqual([null, null]);
  // So the pages about how they are paid lead back to the Studio.
  expect(
    await asRequest(db, () =>
      Promise.all(
        ["money-nobody", moneyId("lantern"), moneyId("pebble")].map(id => moneyOpens(id, new TestClock(EARLY))),
      ),
    ),
  ).toEqual([false, true, true]);
});

it("reads no statement and no balance that V1 left while nobody can be paid", async () => {
  const id = "money-old",
    other = "money-old-too",
    shares = {
      create: [
        { userId: id, percent: 60 },
        { userId: other, percent: 40 },
      ],
    },
    at = new Date("2026-10-20T18:00:00Z"),
    clock = new TestClock(EARLY);
  for (const one of [id, other])
    await db.user.create({
      data: { id: one, name: "Private name", email: one + "@test.ruken.invalid", adultOn: new Date("2015-01-01") },
    });
  await db.game.create({
    data: {
      publicId: "oldbooksaa",
      slug: "oldbooksaa",
      makerUserId: id,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/old",
      ageRating: "age_12",
    },
  });
  const { id: askId } = await db.shareAsk.create({
    data: {
      studioUserId: id,
      state: "agreed",
      askedAt: at,
      endedAt: at,
      parts: {
        create: [
          { userId: id, percent: 60, answer: "yes", answeredAt: at },
          { userId: other, percent: 40, answer: "yes", answeredAt: at },
        ],
      },
    },
  });
  await db.splitVersion.create({ data: { studioUserId: id, fromPeriod: NOVEMBER, askId, at, shares } });
  await asRequest(db, () =>
    inLedger(async tx =>
      postEntry(tx, {
        key: "fix:money-old",
        period: await openMonth(tx, NOVEMBER),
        kind: "correction",
        lines: [
          ["platform:costs", 5000n],
          [`maker:${id}:payable`, -2500n],
          [`maker:${other}:payable`, -2500n],
        ],
      }),
    ),
  );
  const seen = (on: boolean) => asRequest(db, () => moneyPage(id, { on, open: true }, clock)),
    line = (who: string, on: boolean) => asRequest(db, () => moneyRow(who, on, clock));
  expect(await seen(true)).toMatchObject({
    pay: { state: "no-way", cents: 2500 },
    studios: [{ waits: [null, "no-way"] }],
  });
  // V1's hash isn't one of ours, so nothing may even look at such a statement. It names someone who has nothing else here.
  const reader = "money-old-reader";
  await db.user.create({ data: { id: reader, name: "Private name", email: reader + "@test.ruken.invalid" } });
  await db.statement.create({
    data: { makerUserId: id, period: "2026-08", document: { people: [{ userId: reader }] }, totalsHash: "v1" },
  });
  expect(await seen(false)).toMatchObject({
    pay: { state: "off", cents: 0, last: null, held: [] },
    studios: [
      { statements: [], year: null, waits: [null, null], shares: { people: [{ percent: 60 }, { percent: 40 }] } },
    ],
  });
  expect([await line(reader, true), await line(reader, false)]).toEqual([{ asked: false, soFar: null }, null]);
});

it("stays open to someone whose share ended, until every month they shared is final", async () => {
  // The acorn studio shared with nobody till now. This person shares October and November, and nothing from December on.
  const id = "money-before",
    maker = moneyId("acorn"),
    clock = (at: string) => new TestClock(at);
  await db.user.create({
    data: { id, name: "Private name", email: id + "@test.ruken.invalid", adultOn: new Date("2015-01-01") },
  });
  const split = async (fromPeriod: string, at: string, shares: { userId: string; percent: number }[]) => {
    const when = new Date(at),
      { id: askId } = await db.shareAsk.create({
        data: {
          studioUserId: maker,
          state: "agreed",
          askedAt: when,
          endedAt: when,
          parts: { create: shares.map(share => ({ ...share, answer: "yes" as const, answeredAt: when })) },
        },
      });
    await db.splitVersion.create({
      data: { studioUserId: maker, fromPeriod, askId, at: when, shares: { create: shares } },
    });
  };
  await split(OCTOBER, "2026-09-20T18:00:00Z", [
    { userId: maker, percent: 50 },
    { userId: id, percent: 50 },
  ]);
  await split(addMonths(NOVEMBER, 1), "2026-11-20T18:00:00Z", [{ userId: maker, percent: 100 }]);
  const after = clock("2026-12-02T18:00:00Z"),
    seen = await asRequest(db, () => moneyPage(id, GATES, after));
  expect(seen).toMatchObject({
    asks: [],
    studios: [{ yours: false, statements: [], shares: null, waits: [] }],
    pay: { state: "nothing" },
  });
  expect(seen!.studios[0]!.open.map(({ month }) => month)).not.toContain(addMonths(NOVEMBER, 1));
  expect(await asRequest(db, () => Promise.all([moneyOpens(id, after), moneyRow(id, true, after)]))).toEqual([
    true,
    { asked: false, soFar: null },
  ]);
});

it("lets in someone only an ask names, with no amount, until it is taken back", async () => {
  const id = "money-asked",
    clock = new TestClock(EARLY),
    mine = () => asRequest(db, () => moneyPage(id, GATES, clock)),
    line = () => asRequest(db, () => moneyRow(id, true, clock));
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2015-01-01"),
      makerPage: { create: { handle: id, name: "Asked", listed: true } },
    },
  });
  expect([await mine(), await line()]).toEqual([null, null]);
  const ask = await asRequest(db, () =>
    askForShares(
      moneyId("lantern"),
      [
        { handle: null, percent: 50 },
        { handle: "test-money-wilhelmina", percent: 40 },
        { handle: id, percent: 10 },
      ],
      clock,
    ),
  );
  if ("problem" in ask) throw new Error(ask.problem);
  expect(await mine()).toEqual({
    asks: [{ id: ask.asked, asker: "Test Lantern Workshop", handle: "test-money-lantern", answer: null }],
    studios: [],
    pay: null,
    under18: false,
    leastCents: 2500,
    paused: false,
    late: null,
    missing: [],
  });
  expect(await line()).toEqual({ asked: true, soFar: null });
  // What they said doesn't wait for them any more, and still lets them in.
  expect(await asRequest(db, () => answerShares(ask.asked, id, "yes", clock))).toBe("open");
  expect([(await mine())!.asks, await line()]).toEqual([
    [{ id: ask.asked, asker: "Test Lantern Workshop", handle: "test-money-lantern", answer: "yes" }],
    { asked: false, soFar: null },
  ]);
  // The two who share it now see who it waits for, and nothing about the pay of someone who has no part yet.
  for (const code of ["lantern", "wilhelmina"]) {
    const {
      studios: [lantern],
    } = await page(code);
    expect(lantern!.shares!.ask).toEqual({
      id: ask.asked,
      waitsFor: ["Test Wilhelmina Vandenberghe-Okonkwo-Lee"],
      stuck: false,
    });
    expect([lantern!.shares!.people.find(({ name }) => name === "Asked"), waitsIn(lantern!).Asked]).toEqual([
      { name: "Asked", you: false, percent: 0, next: 0, asked: 10 },
      null,
    ]);
  }
  expect(await asRequest(db, () => answerShares(ask.asked, moneyId("lantern"), "take_back", clock))).toBe("taken_back");
  expect([await mine(), await line()]).toEqual([null, null]);
});

it("opens a studio to someone new from the last yes on, and shows nothing it made before they share it", async () => {
  const { id } = await db.shareAsk.findFirstOrThrow({ where: { studioUserId: moneyId("kite"), state: "open" } }),
    kite = async (at: string) => (await page("pebble", at)).studios.find(({ yours }) => !yours);
  expect(await kite(EARLY)).toBeUndefined();
  expect(await asRequest(db, () => answerShares(id, moneyId("pebble"), "yes", new TestClock(EARLY)))).toBe("agreed");
  expect(await kite(EARLY)).toMatchObject({
    yours: false,
    open: [],
    year: null,
    statements: [],
    shares: {
      from: addMonths(NOVEMBER, 1),
      ask: null,
      people: [
        { percent: 100, next: 70 },
        { you: true, percent: 0, next: 30 },
      ],
    },
    waits: ["waits", null],
  });
  expect(await kite("2026-12-05T18:00:00Z")).toMatchObject({
    open: [{ month: addMonths(NOVEMBER, 1), cents: 0 }],
    year: null,
    statements: [],
    shares: { from: null, people: [{ percent: 70 }, { percent: 30 }] },
  });
});

it("promises a payday only to who is on its list, once it has one", async () => {
  const at = new Date("2026-11-08T15:00:00Z"),
    refused = { sentCents: 1375, sendingAt: at, endedAt: at, state: "failed" as const, reason: "person" };
  await db.payRun.create({
    data: {
      id: "money-page-list",
      kind: "makers",
      period: OCTOBER,
      state: "asked",
      askId: "money-page-list-ask",
      count: 1,
      totalCents: 5483n,
      listHash: "hash",
      startsOn: new Date("2026-11-16"),
      createdById: "seed-staff-money",
      createdAt: at,
      payouts: {
        create: [
          {
            userId: moneyId("wilhelmina"),
            wayId: moneyId("waywilhelmina"),
            cents: 5483,
            state: "ready",
            createdAt: at,
          },
          { userId: moneyId("ansel"), wayId: moneyId("wayansel"), cents: 1375, createdAt: at, ...refused },
        ],
      },
    },
  });
  expect([(await pay("wilhelmina")).coming, (await pay("lantern")).coming, await next("lantern")]).toMatchObject([
    "2026-11-16",
    "2026-12-15",
    { cents: 8225, on: "2026-12-15" },
  ]);
  expect((await statement("lantern", SEPTEMBER))!.coming).toBe("2026-12-15");
  // The bank didn't refuse that one, so it isn't the day the bank said no.
  expect((await pay("ansel")).refusedOn).toBe("2026-09-25");
});

it("says nothing about the pay of someone who left, and nothing of today to someone who shares it no more", async () => {
  const waits = async (code: string) =>
    Object.fromEntries(
      (await statement("harbor", SEPTEMBER, code))!.people.map(({ name, mine, waits }) => [name, mine ?? waits]),
    );
  expect(await waits("hugo")).toMatchObject({
    "Test Hugo": "waits",
    "Test Harbor Collective": "no-way",
    "Test Greta": "waits",
  });
  await db.user.update({ where: { id: moneyId("greta") }, data: { status: "deleted" } });
  expect((await waits("harbor")).null).toBeNull();
  const [harbor] = (await page("harbor")).studios;
  // Their 8% went back to the studio, so the shares of today don't have them.
  const { people } = harbor!.shares!;
  expect([
    people.find(({ you }) => you)?.percent,
    people.filter(({ name }) => name === null || name === "Test Greta"),
  ]).toEqual([28, []]);

  const at = new Date("2026-10-20T18:00:00Z"),
    only = [{ userId: moneyId("harbor"), percent: 100 }];
  const { id } = await db.shareAsk.create({
    data: { studioUserId: moneyId("harbor"), state: "agreed", askedAt: at, endedAt: at, parts: { create: only } },
  });
  await db.splitVersion.create({
    data: { studioUserId: moneyId("harbor"), fromPeriod: NOVEMBER, askId: id, at, shares: { create: only } },
  });
  expect(
    new Set(Object.entries(await waits("hugo")).map(([name, word]) => [name === "Test Hugo", word].join())),
  ).toEqual(new Set(["true,waits", "false,"]));
  // The maker still reads it.
  expect(await waits("harbor")).toMatchObject({ "Test Hugo": "waits" });
});

it("tells two people with one name apart by their Ruken address, on Money and in a statement", async () => {
  const names = async () =>
    [(await page("lantern")).studios[0]!.shares!.people, (await statement("lantern", SEPTEMBER))!.people].map(people =>
      people.map(({ name }) => name),
    );
  const { userId, name } = await db.makerPage.findFirstOrThrow({ where: { userId: moneyId("wilhelmina") } }),
    apart = ["Test Lantern Workshop · @test-money-lantern", "test lantern workshop · @test-money-wilhelmina"];
  await db.makerPage.update({ where: { userId }, data: { name: "test lantern workshop" } });
  expect(await names()).toEqual([apart, apart]);
  await db.makerPage.update({ where: { userId }, data: { name } });
});

it("shows the last pay while nothing newer is owed, and which statements it paid", async () => {
  const userId = moneyId("lantern"),
    id = "money-page-payout",
    at = new Date("2026-10-15T15:00:00Z"),
    paidAt = new Date("2026-10-16T15:00:00Z");
  await db.payRun.create({
    data: {
      id: "money-page-run",
      kind: "makers",
      period: SEPTEMBER,
      state: "approved",
      askId: "money-page-ask",
      count: 1,
      totalCents: 8225n,
      listHash: "hash",
      startsOn: new Date("2026-10-15"),
      createdById: "seed-staff-money",
      createdAt: at,
      approvedAt: at,
    },
  });
  await db.payout.create({
    data: {
      id,
      runId: "money-page-run",
      userId,
      wayId: moneyId("waylantern"),
      cents: 8225,
      sentCents: 8225,
      state: "sending",
      sendingAt: at,
      createdAt: at,
    },
  });
  await asRequest(db, () =>
    inLedger(async tx =>
      postEntry(tx, {
        key: `payout:${id}:start`,
        period: await openMonth(tx, NOVEMBER),
        kind: "transfer",
        lines: [
          [`maker:${userId}:payable`, 8225n],
          ["payouts:sending", -8225n],
        ],
      }),
    ),
  );
  // Nobody knows yet whether it went, so no day is named. Once it went it has none either, as its payday is over.
  const last = async (when: string) => {
    const { state, last } = await pay("lantern", when);
    return [state, last?.on, last?.arrived];
  };
  expect([await last("2026-10-15T18:00:00Z"), await last(EARLY)]).toEqual([
    ["in-flight", null, false],
    ["in-flight", null, false],
  ]);
  await db.payout.update({ where: { id }, data: { state: "sent", providerId: "fake:payout:money-page", sentAt: at } });
  expect([await last("2026-10-15T18:00:00Z"), await last(EARLY)]).toEqual([
    ["nothing", "2026-10-15", false],
    ["nothing", null, false],
  ]);
  await db.payout.update({ where: { id }, data: { state: "paid", paidAt } });
  const { pay: own, studios } = await page("lantern");
  expect(own).toMatchObject({
    state: "nothing",
    cents: 0,
    coming: null,
    last: { cents: 8225, on: "2026-10-16", arrived: true, way: { kind: "bank", last4: "6789" } },
  });
  expect(studios[0]!.statements.map(({ mine, paidOn }) => [mine, paidOn])).toEqual([
    ["part", null],
    ["paid", "2026-10-16"],
  ]);
  expect(await next("lantern")).toBeNull();
  expect(await statement("lantern", SEPTEMBER)).toMatchObject({
    paid: "2026-10-16",
    coming: null,
    people: [
      { way: { kind: "bank", last4: "6789" }, mine: "part" },
      { you: false, way: null },
    ],
  });
  // A sharer isn't told that the maker was paid, or how.
  expect(await statement("lantern", SEPTEMBER, "wilhelmina")).toMatchObject({
    paid: null,
    coming: "2026-11-16",
    people: [
      { way: null, waits: null },
      { you: true, way: { kind: "usdc" } },
    ],
  });

  // Someone whose pay still waits on that list gets no day once its payday is over, as it can go out any hour. On the day itself nothing is late.
  const waits = moneyId("wilhelmina");
  await db.payout.updateMany({
    where: { runId: "money-page-list", userId: waits },
    data: { state: "left_out", reason: "stopped", endedAt: at },
  });
  await db.payout.create({
    data: {
      id: "money-page-waits",
      runId: "money-page-run",
      userId: waits,
      wayId: moneyId("waywilhelmina"),
      cents: 5483,
      state: "ready",
      createdAt: at,
    },
  });
  const told = async (when: string) => {
    const { state, coming, overdue } = await pay("wilhelmina", when),
      one = (await statement("lantern", SEPTEMBER, "wilhelmina", when))!;
    return [state, coming, overdue, one.coming, one.overdue];
  };
  expect(await told("2026-10-15T18:00:00Z")).toEqual(["ready", "2026-10-15", false, "2026-10-15", false]);
  expect(await told("2026-10-16T18:00:00Z")).toEqual(["ready", null, true, null, true]);
  expect([await told(EARLY), await next("wilhelmina")]).toEqual([["ready", null, true, null, true], null]);
});

it("shows the rest when a statement isn't as it was written, says that one is missing, and logs which", async () => {
  const id = "money-changed",
    clock = new TestClock(EARLY),
    finalAt = new Date("2026-03-10T18:00:00Z");
  await db.user.create({
    data: { id, name: "Changed", email: id + "@test.ruken.invalid", adultOn: new Date("2015-01-01") },
  });
  const good = await aStatement(db, { maker: id, period: "2026-01", finalAt });
  await db.ledgerPeriod.createMany({
    data: { period: "2026-02", state: "final", closedAt: finalAt, finalAt },
    skipDuplicates: true,
  });
  const { id: broken } = await db.statement.create({
    data: { makerUserId: id, period: "2026-02", document: { people: [{ userId: id }] }, totalsHash: "another" },
  });
  // The year has no sum, because it would be short.
  const seen = await asRequest(db, () => moneyPage(id, GATES, clock));
  expect(seen).toMatchObject({
    missing: [broken],
    pay: { cents: 0 },
    studios: [{ yours: true, year: null, statements: [{ id: good, cents: 780 }] }],
  });
  expect(seen!.studios[0]!.statements).toHaveLength(1);
  await expect(asRequest(db, () => statementPage(broken, id, clock))).rejects.toMatchObject({
    name: new StatementChanged().name,
    statement: broken,
  });
  const logged = spyOn(console, "error").mockImplementation(() => {}),
    url = new URL("https://test.ruken.invalid/studio/money");
  try {
    const opened = await asRequest(db, async () =>
      load({
        url,
        request: new Request(url),
        setHeaders: () => {},
        depends: () => {},
        locals: { viewer: { userId: id, sessionId: "session" }, held: null, root: { auth: { production: false } } },
      } as never),
    );
    expect(opened).toMatchObject({ page: { missing: [broken], studios: [{ statements: [{ id: good }] }] } });
    expect(logged.mock.calls).toEqual([
      [`Statement ${broken} isn't as it was written. A person has to look at it now.`],
    ]);
  } finally {
    logged.mockRestore();
  }
});
