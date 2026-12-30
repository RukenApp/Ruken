import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn, type Mock } from "bun:test";
import { takingsOf } from "../../../src/features/money/adapters.ts";
import { addMonths, monthOf } from "../../../src/features/money/calendar.ts";
import type { Takings } from "../../../src/features/money/ports.ts";
import { fixRoom, fixRow, staffLoad, type Access } from "../../../src/features/staff/staff.ts";
import type { FixLook, FixView } from "../../../src/features/staff/rooms/fixes.browser.ts";
import { asRequest, stoppingAt } from "../../support/books.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../../support/code-app.ts";
import { bankSays, disputed, hears, sharesWith } from "../../support/dispute.ts";
import { empty } from "../../support/empty.ts";
import { atWork, leaves, LEFT } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The staff's form to put a mistake right. The books have one sale of $4.99, and last month is final.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("fixes" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const rootOf = (production = false) =>
  ({ auth: { baseURL: origin, secret: "test", production }, staff: { sealKey } }) as unknown as App.Locals["root"];
let listed: Mock<Takings["disputes"]>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
}, 60_000);
afterAll(async () => {
  listed?.mockRestore();
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  // The books' people and payments have the same ids in every test, so what was said or settled about one before isn't about this one. Some of the people leave.
  await empty(db, "StaffRecord", "StaffAsk");
  await db.user.updateMany({ where: { status: "deleted" }, data: { status: "active" } });
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
  await codeApps(db, ...people.map(idOf));
  listed?.mockRestore();
  listed = spyOn(takingsOf(rootOf()), "disputes").mockImplementation(async () => []);
});

const LAST = addMonths(monthOf(Date.now()), -1),
  NOW = monthOf(Date.now()),
  WHY = "Two sales were missing.";
const event = (who: Who, params: object, method: string, body?: object, { production = false, from = origin } = {}) =>
  ({
    params,
    url: new URL(origin),
    locals: { root: rootOf(production), viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method,
      body: body && JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    }),
  }) as never;
const reads = <T>(who: Who, read: (access: Access) => Promise<T>) =>
  asRequest(db, () => staffLoad(event(who, {}, "GET"), "money_see", read));
const page = (who: Who = "noor"): Promise<FixView> => reads(who, access => fixRoom(access, rootOf()));
const row = (who: Who = "noor") => reads(who, fixRow);
type Said = { says?: string; code?: string; done?: boolean } & Partial<FixLook>;
async function said(response: Response) {
  const raw = await response.text();
  return { status: response.status, ...((raw ? JSON.parse(raw) : {}) as Said) };
}
async function press(who: Who, body: object, more?: Parameters<typeof event>[4]) {
  const { POST } = await import("../../../src/routes/api/staff/money/fixes/+server.ts");
  return said(await asRequest(db, async () => POST(event(who, {}, "POST", body, more))));
}
async function answer(who: Who, id: string, body: object, on: Parameters<typeof asRequest>[0] = db) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  return said(await asRequest(on, async () => PUT(event(who, { id }, "PUT", body))));
}
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const yes = async (typed?: string) => ({ do: "yes", code: typed ?? (await numbersNow()) });
/** The same fix, asked for with the numbers of now and all that the page knew. */
const asks = async (body: object, more: object = {}) => ({
  ...body,
  code: await numbersNow(),
  alone: false,
  last: (await page()).last,
  ...more,
});
const lines = async (kind: string, id: string) =>
  (
    await db.staffRecord.findMany({
      where: { subjectKind: kind, subjectId: id },
      orderBy: [{ at: "asc" }, { action: "asc" }],
    })
  ).map(({ action, actorId, why, doneAlone }) => [action, people.find(who => idOf(who) === actorId), why, doneAlone]);

/** One sale, whose maker has a page, and last month final. */
async function sold(maker?: Who) {
  const made = await disputed(db, maker && { maker: idOf(maker) }),
    handle = "studio-" + made.studio.toLowerCase().slice(0, 20);
  await db.makerPage.upsert({
    where: { userId: made.studio },
    create: { userId: made.studio, handle, name: "The studio" },
    update: { handle },
  });
  await made.books.final(LAST);
  const before = await made.books.accounts();
  return {
    ...made,
    handle,
    before,
    line: (cents: number, more: object = {}) => ({
      against: "maker",
      studio: handle,
      about: LAST,
      cents,
      why: WHY,
      ...more,
    }),
    /** What each account has more or less of than at first. */
    moved: async () => {
      const now = await made.books.accounts();
      return Object.fromEntries(
        [...new Set([...Object.keys(before), ...Object.keys(now)])]
          .map(one => [one, (now[one] ?? 0) - (before[one] ?? 0)])
          .filter(([, cents]) => cents),
      );
    },
  };
}
/** Asks for it, and answers the ask's id. Nobody's numbers count twice, so a second ask in one test is someone else's. */
async function asked(body: object, who: Who = "noor") {
  expect(await press(who, await asks(body))).toEqual({ status: 200, done: false });
  return (await page()).last!;
}
const books = (cents: number, more: object = {}) => ({ against: "books", cents, why: "A fee was wrong.", ...more });

describe("looking at a fix", () => {
  it("says every sum it moves and the statement it goes on, and keeps nothing", async () => {
    const { line, studio, moved } = await sold(),
      { last } = await page();
    for (const cents of [500, -120])
      expect(await press("noor", line(cents, { look: true }))).toEqual({
        status: 200,
        alone: false,
        fix: { cents, maker: { name: studio }, month: NOW, about: LAST, says: WHY, settles: null },
      });
    expect(await press("noor", books(-25, { look: true }))).toEqual({
      status: 200,
      alone: false,
      fix: { cents: -25, maker: null, month: NOW, about: null, says: null, settles: null },
    });
    expect([await moved(), (await page()).last, await row()]).toEqual([{}, last, { ask: null }]);
  });

  it("says what is wrong with it before anybody types numbers", async () => {
    const { line, studio } = await sold(),
      wrong = async (body: object) => {
        const { status, says } = await press("noor", { ...body, look: true });
        return [status, says];
      };
    expect(await wrong(line(500, { studio: "nobody-has-this" }))).toEqual([409, "No maker has that address."]);
    expect(await wrong(line(500, { about: NOW }))).toEqual([409, "Pick a month that's final."]);
    expect(await wrong(line(0))).toEqual([409, "Type an amount of money, like 12.40."]);
    expect(await wrong(books(0))).toEqual([409, "Type an amount of money, like 12.40."]);
    expect(await wrong(books(25, { odd: "not-on-the-list" }))).toEqual([
      409,
      "This fits the books now, or somebody settled it. Look at the list again.",
    ]);
    await db.moneyLeaving.create({
      data: { userId: studio, lastDay: new Date(Date.now() - 3 * 864e5), at: new Date() },
    });
    expect(await wrong(line(-100_000))).toEqual([409, "This maker is leaving, and we owe them less than that."]);
    await db.user.update({ where: { id: studio }, data: { status: "deleted" } });
    expect(await wrong(line(5))).toEqual([409, "This maker left, so nothing can go on their statement."]);
    for (const body of [
      {},
      line(1.5),
      line(5, { why: " " }),
      line(5, { why: "a".repeat(501) }),
      books(5, { studio: "x" }),
      line(1e12),
      { ...line(5), against: "both" },
    ])
      expect((await press("noor", { ...body, look: true })).status).toBe(400);
  });

  it("isn't there for someone with no money room, nor while money is off", async () => {
    await sold();
    await expect(page("kai")).rejects.toMatchObject({ status: 404 });
    expect((await page("lena")).can).toBe(false);
    expect([
      (await press("lena", books(25, { look: true }))).status,
      (await press("noor", books(25, { look: true }), { production: true })).status,
      (await press("noor", books(25, { look: true }), { from: "https://other.test" })).status,
    ]).toEqual([404, 404, 403]);
  });
});

describe("a fix with two people", () => {
  it.each([
    ["gives a maker money", 500],
    ["takes some off", -120],
  ] as const)("%s only after the second yes, with right numbers", async (_, cents) => {
    const { line, studio, moved } = await sold();
    expect(await press("noor", await asks(line(cents), { code: await wrongNumbers() }))).toEqual({
      status: 409,
      code: "wrong",
    });
    const id = await asked(line(cents));
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id } })).payload).toEqual({
      makerUserId: studio,
      cents,
      about: LAST,
      says: WHY,
      first: [studio],
    });
    // Whoever says yes reads the same sums.
    expect((await page("ava")).asks).toMatchObject([
      {
        id,
        seat: "second",
        code: true,
        cents,
        why: WHY,
        about: { id: "", name: studio },
        fix: { cents, maker: { name: studio }, month: NOW, about: LAST, says: WHY },
      },
    ]);
    expect([await row("noor"), await row("ava")]).toEqual([{ ask: "asked" }, { ask: "yours" }]);
    expect((await answer("noor", id, await yes(await numbersNow(1)))).status).toBe(404);
    expect(await answer("ava", id, await yes(await wrongNumbers()))).toMatchObject({ status: 409, code: "wrong" });
    expect(await moved()).toEqual({});
    expect((await answer("ava", id, await yes())).status).toBe(200);
    expect(await moved()).toEqual({ "platform:costs": cents, ["studios:" + NOW]: -cents });
    expect(await db.studioLine.findMany({ where: { kind: "fix" } })).toMatchObject([
      { makerUserId: studio, refId: id, period: NOW, aboutPeriod: LAST, cents, says: WHY },
    ]);
    expect(await lines("money_fix", "fix-" + studio)).toEqual([
      ["ask.make", "noor", WHY, false],
      ["money.fix", "ava", null, false],
    ]);
    // The same yes again moves nothing more.
    await answer("ava", id, await yes(await numbersNow(1)));
    expect(await moved()).toEqual({ "platform:costs": cents, ["studios:" + NOW]: -cents });
  });

  it("puts Ruken's own books right, and no maker's money changes", async () => {
    const { moved } = await sold(),
      id = await asked(books(-25));
    expect((await answer("sam", id, await yes())).status).toBe(200);
    expect([await moved(), await db.studioLine.count({ where: { kind: "fix" } })]).toEqual([
      { "coinflow:held": -25, "platform:costs": 25 },
      0,
    ]);
  });

  it("leaves nothing half done when the yes stops at any write", async () => {
    const { line, moved } = await sold(),
      id = await asked(line(500));
    let stops = 0;
    while (
      stops < 20 &&
      (await answer("ava", id, await yes(), stoppingAt(db, stops + 1)).then(
        ({ status }) => status !== 200,
        () => true,
      ))
    ) {
      stops++;
      expect([
        await moved(),
        (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer,
        await db.studioLine.count({ where: { kind: "fix" } }),
      ]).toEqual([{}, null, 0]);
    }
    // The entry, the maker's line and the record's line at least.
    expect(stops).toBeGreaterThan(2);
    expect(await moved()).toEqual({ "platform:costs": 500, ["studios:" + NOW]: -500 });
  });

  it("is refused when the maker left before the yes, and uses up no numbers", async () => {
    const { line, studio, moved } = await sold(),
      id = await asked(line(500));
    await db.user.update({ where: { id: studio }, data: { status: "deleted" } });
    expect(await answer("ava", id, await yes())).toMatchObject({
      status: 409,
      says: "This maker left, so nothing can go on their statement.",
    });
    expect(await moved()).toEqual({});
    expect((await answer("noor", id, { do: "take-back" })).status).toBe(200);
    const next = await asked(books(25), "sam");
    expect((await answer("ava", next, await yes())).status).toBe(200);
  });

  it.each(leaves)("moves nothing once whoever asked for it %s, and the ask is taken back", async (_, tick, goes) => {
    if (tick) here.noor = await atWork(db, idOf("noor"), "help", ["money"]);
    const { line, studio, moved } = await sold(),
      id = await asked(line(500)),
      code = await numbersNow();
    await goes(db, idOf("noor"));
    expect(await answer("ava", id, await yes(code))).toMatchObject({ status: 409, says: LEFT });
    expect([await moved(), (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer]).toEqual([
      {},
      "taken_back",
    ]);
    expect(await lines("money_fix", "fix-" + studio)).toEqual([
      ["ask.make", "noor", WHY, false],
      ["ask.take_back", "ava", LEFT, false],
    ]);
    // Someone at work can ask for it at once, and the numbers of that yes still count.
    expect((await answer("ava", await asked(line(500), "sam"), await yes(code))).status).toBe(200);
    expect(await moved()).toEqual({ "platform:costs": 500, ["studios:" + NOW]: -500 });
  });

  it("is still done when whoever asked for it has another job that can ask for it too", async () => {
    const { line } = await sold(),
      id = await asked(line(500));
    await atWork(db, idOf("noor"), "lead");
    expect((await answer("ava", id, await yes())).status).toBe(200);
  });

  it("never takes the yes of the maker while someone else can give it", async () => {
    const { line } = await sold("ava"),
      id = await asked(line(500));
    expect((await page("ava")).asks).toMatchObject([{ id, seat: "first" }]);
    expect((await answer("ava", id, await yes())).status).toBe(404);
    expect((await answer("sam", id, await yes())).status).toBe(200);
  });

  it.each([
    ["before", false],
    ["after", true],
  ] as const)("never takes the yes of someone who got a share of the studio %s the ask", async (_, late) => {
    const { line, studio } = await sold();
    if (!late) await sharesWith(db, studio, idOf("ava"), NOW);
    const id = await asked(line(500));
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id } })).payload).toMatchObject({
      first: late ? [studio] : [studio, idOf("ava")],
    });
    if (late) await sharesWith(db, studio, idOf("ava"), NOW);
    expect((await page("ava")).asks).toMatchObject([{ id, seat: "first" }]);
    expect((await answer("ava", id, await yes())).status).toBe(404);
    expect((await answer("sam", id, await yes())).status).toBe(200);
  });

  it("is one press for someone alone, and the same press again is refused", async () => {
    const { line, studio, moved } = await sold("noor");
    await only("noor");
    expect((await press("noor", line(500, { look: true }))).alone).toBe(true);
    const body = await asks(line(500), { alone: true });
    expect(await press("noor", body)).toEqual({ status: 200, done: true });
    expect(await lines("money_fix", "fix-" + studio)).toEqual([
      ["ask.make", "noor", WHY, false],
      ["money.fix", "noor", WHY, true],
    ]);
    // Its answer was lost, so they type new numbers on the page they had.
    expect(await press("noor", { ...body, code: await numbersNow(1) })).toMatchObject({
      status: 409,
      says: "Someone changed this while you had it open. This is how it is now.",
    });
    expect(await moved()).toEqual({ "platform:costs": 500, ["studios:" + NOW]: -500 });
  });

  it("waits once for each studio and once for the books", async () => {
    const { line } = await sold();
    await asked(line(500));
    expect(await press("sam", await asks(line(300)))).toMatchObject({
      status: 409,
      says: "Someone already asked for this. It waits for a second yes.",
    });
    expect(await press("sam", await asks(books(25)))).toEqual({ status: 200, done: false });
    expect((await page()).asks).toHaveLength(2);
  });
});

describe("what doesn't fit the books", () => {
  it("names a payment that came as two, and the yes to a fix of 0 settles it", async () => {
    const { books: rows, payment, moved } = await sold(),
      twice = await rows.charge(new Date(Date.now() - 4 * 864e5).toISOString(), { paymentId: "pay-" + payment });
    const settles = { what: "payment", why: "clash", cents: 999, number: "pay-" + payment };
    expect(await page()).toMatchObject({ odd: [{ id: twice, ...settles }], sure: true });
    expect((await press("noor", books(0, { odd: twice, look: true }))).fix).toMatchObject({ cents: 0, settles });
    const id = await asked(books(0, { odd: twice }));
    expect(await db.staffAsk.findUniqueOrThrow({ where: { id } })).toMatchObject({
      subjectKind: "money_odd",
      subjectId: twice,
      payload: { cents: 0, settles, first: [] },
    });
    expect((await answer("ava", id, await yes())).status).toBe(200);
    expect([(await page()).odd, await moved()]).toEqual([[], {}]);
    expect(await press("noor", await asks(books(0, { odd: twice })))).toMatchObject({
      status: 409,
      says: "This fits the books now, or somebody settled it. Look at the list again.",
    });
  });

  it("names a refund and disputes that don't fit, and none that do", async () => {
    const { books: rows, payment } = await sold(),
      charge = await rows.charge(new Date(Date.now() - 4 * 864e5).toISOString());
    listed.mockImplementation(async () => [
      bankSays(payment, "open"),
      bankSays(payment, "open", { id: "dp-more", cents: 500 }),
      bankSays("nothing", "open"),
      bankSays(charge, "open", { cents: 999 }),
    ]);
    // Its payment isn't in the books yet, so that dispute only waits.
    expect((await page()).odd).toEqual([
      { id: "dp-more", what: "dispute", why: "amount", cents: 500, number: "dp-more" },
      { id: "dp-nothing", what: "dispute", why: "payment", cents: 499, number: "dp-nothing" },
    ]);
    // The books have another amount for a payment that then goes back.
    await db.moneyIn.create({
      data: {
        kind: "membership",
        sourceId: charge,
        paymentId: "pay-" + charge,
        period: NOW,
        cents: 500,
        taxCents: 0,
        feeCents: 60,
        makersCents: 220,
        rukenCents: 220,
        rules: 1,
        at: new Date(),
      },
    });
    await rows.refund(charge, new Date().toISOString());
    listed.mockImplementation(async () => []);
    expect((await page()).odd).toEqual([
      { id: "refund-" + charge, what: "refund", why: "amount", cents: 999, number: "pay-" + charge },
    ]);
  });

  it("is refused when the dispute it settles fits by the yes, and nothing of it is kept", async () => {
    const { books: rows, game, studio, moved } = await sold(),
      late = "latesale";
    listed.mockImplementation(async () => [bankSays(late, "open")]);
    const id = await asked(books(-499, { odd: "dp-" + late }));
    // Its sale arrives after all.
    await rows.sale(game, studio, new Date(Date.now() - 4 * 864e5).toISOString(), late);
    expect(await answer("ava", id, await yes())).toMatchObject({
      status: 409,
      says: "This fits the books now, or somebody settled it. Look at the list again.",
    });
    expect([await moved(), (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer]).toEqual([{}, null]);
    // A no doesn't mind, and the numbers weren't used up.
    expect((await answer("sam", id, { do: "no", why: "It came in." })).status).toBe(200);
    const next = await asked(books(25), "sam");
    expect((await answer("ava", next, await yes())).status).toBe(200);
  });

  it("shows a settled dispute again when it changes at Coinflow, and never posts it by itself", async () => {
    const { payment, moved } = await sold(),
      more = "dp-" + payment + "-more",
      says = (cents: number, state: "open" | "answered" | "lost" = "open") =>
        bankSays(payment, state, { id: more, cents });
    const odd = async (now: ReturnType<typeof bankSays>) => {
      listed.mockImplementation(async () => [now]);
      await hears(db, now);
      return (await page()).odd.map(({ why, cents }) => [why, cents]);
    };
    expect(await odd(says(500))).toEqual([["amount", 500]]);
    expect((await answer("ava", await asked(books(-500, { odd: more })), await yes())).status).toBe(200);
    const fixed = await moved();
    // An answer moves no money, so that one stays settled.
    for (const now of [says(500), says(500, "answered")]) expect(await odd(now)).toEqual([]);
    for (const [now, why] of [
      [says(600), "amount"],
      [says(500, "lost"), "amount"],
      [says(499), "settled"],
      [says(499, "lost"), "settled"],
    ] as const)
      expect(await odd(now)).toEqual([[why, now.cents]]);
    // Nothing of it was counted a second time.
    expect([await moved(), await db.moneyDispute.count({ where: { providerDisputeId: more } })]).toEqual([fixed, 0]);
    expect((await press("noor", books(0, { odd: more, look: true }))).fix).toMatchObject({
      cents: 0,
      settles: { why: "settled", cents: 499 },
    });
    expect(
      (await answer("ava", await asked(books(0, { odd: more }), "sam"), await yes(await numbersNow(1)))).status,
    ).toBe(200);
    expect([await odd(says(499, "lost")), await moved()]).toEqual([[], fixed]);
  });

  it("says that there can be more when Coinflow doesn't answer, and settles none of its disputes", async () => {
    await sold();
    listed.mockImplementation(async () => {
      throw new Error("no answer");
    });
    expect(await page()).toMatchObject({ odd: [], sure: false });
    expect(await press("noor", books(0, { odd: "dp-more", look: true }))).toMatchObject({
      status: 409,
      says: "Coinflow didn't answer, so we can't check that one. Try again.",
    });
  });
});
