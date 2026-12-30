import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn, type Mock } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { payHour } from "../../../src/features/money/payday.ts";
import type { Payouts } from "../../../src/features/money/ports.ts";
import { cashOutRoom, cashOutRow, staffLoad, type Access } from "../../../src/features/staff/staff.ts";
import type { CashOutAnswer, CashOutView } from "../../../src/features/staff/rooms/cash-out.browser.ts";
import { FIRST_FEE_CENTS } from "../../../src/features/money/cash-out.ts";
import { asRequest, stoppingAt } from "../../support/books.ts";
import { BANK, cashAsked, loses, ownMoney } from "../../support/cash-out.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../../support/code-app.ts";
import { empty } from "../../support/empty.ts";
import { atWork, leaves, LEFT } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The staff's page for Ruken's own money: what is ready, a cash-out that two people agree to, where it goes and what is kept back.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("cash" + who).padEnd(24, "0");
const WALLET = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  MOVED = "The owner changed where Ruken's money goes. Look at it again.",
  DOWN = "Coinflow didn't answer. Try again.";
let database: TestDatabase,
  db: TestDatabase["prisma"],
  here: Record<Who, Awaited<ReturnType<typeof atWork>>>,
  held: Mock<Payouts["held"]>;
const rootOf = (production = false) =>
  ({ auth: { baseURL: origin, secret: "test", production }, staff: { sealKey } }) as unknown as App.Locals["root"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
  held = spyOn(payoutsOf(rootOf()), "held");
}, 60_000);
afterAll(async () => {
  held?.mockRestore();
  await database?.stop();
});
/** $500.00 of last month is ready for Ruken, and Fern is owed $300.00 of it. */
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await empty(db, "StaffRecord", "StaffAsk");
  await db.staffSwitch.deleteMany();
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
  held.mockReset().mockImplementation(async () => ({ readyCents: 1_000_000, comingCents: 0, owedCents: 0 }));
  await ownMoney(db, 50_000, ["fern", 30_000]);
});

interface How {
  production?: boolean;
  from?: string;
  on?: Parameters<typeof asRequest>[0];
}
const event = (
  who: Who,
  params: object,
  method: string,
  body?: object,
  { production = false, from = origin }: How = {},
) =>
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
const page = (who: Who = "noor"): Promise<CashOutView> => reads(who, access => cashOutRoom(access));
type Said = { status: number; says?: string; code?: string } & Partial<CashOutAnswer>;
async function said(response: Response): Promise<Said> {
  const raw = await response.text();
  return { status: response.status, ...(raw ? JSON.parse(raw) : {}) };
}
/** Six numbers that count, also when this person just used some. */
async function fresh(who: Who) {
  await codeApps(db, idOf(who));
  return numbersNow();
}
async function ask(who: Who, body: object = {}, how: How = {}) {
  const { POST } = await import("../../../src/routes/api/staff/money/cash-out/+server.ts"),
    whole = { cents: 20_000, way: BANK, code: await fresh(who), alone: false, ...body };
  return said(await asRequest(how.on ?? db, async () => POST(event(who, {}, "POST", whole, how))));
}
async function halt(who: Who, run: string, body: object = { stop: true, why: "Rent is due first." }, how: How = {}) {
  const { PUT } = await import("../../../src/routes/api/staff/money/cash-out/[run=id]/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, { run }, "PUT", body, how))));
}
async function move(who: Who, body: object = { kind: "bank" }, how: How = {}) {
  const { PUT } = await import("../../../src/routes/api/staff/money/way/+server.ts"),
    whole = { code: await fresh(who), alone: false, ...body };
  return said(await asRequest(db, async () => PUT(event(who, {}, "PUT", whole, how))));
}
async function keep(who: Who, body: object, how: How = {}) {
  const { PUT } = await import("../../../src/routes/api/staff/money/reserve/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, {}, "PUT", body, how))));
}
async function answer(who: Who, id: string, body: object) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, { id }, "PUT", body))));
}
const yes = async (who: Who, id: string) => answer(who, id, { do: "yes", code: await fresh(who) });
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const lines = async () =>
  (await db.staffRecord.findMany({ where: { room: "money" }, orderBy: [{ at: "asc" }, { action: "asc" }] })).map(
    ({ action, actorId, why, doneAlone }) => [action, people.find(who => idOf(who) === actorId), why, doneAlone],
  );
const runs = async () => (await db.payRun.findMany({ orderBy: { createdAt: "asc" } })).map(({ state }) => state);
const open = () => db.staffAsk.count({ where: { answer: null } }),
  WHY = "Ruken's own share.",
  WHERE = "Where Ruken's money goes.";

describe("the page", () => {
  it("says what is ready and what it is made of, and never the bank itself", async () => {
    const view = await page();
    expect(view).toMatchObject({
      can: true,
      alone: false,
      owner: false,
      off: false,
      open: false,
      holds: null,
      odd: [],
      sum: {
        kept: 50_000 + 2 * FIRST_FEE_CENTS,
        lost: 0,
        owing: 0,
        drawn: 0,
        costs: 0,
        back: 0,
        fees: 2 * FIRST_FEE_CENTS,
        less: 0,
        ready: 50_000,
        short: 0,
        owed: 30_000,
        later: 0,
      },
      places: [{ id: BANK, kind: "bank", last4: "7781" }],
      ask: null,
      ways: [],
      no: null,
      lost: [],
      before: [],
    });
    expect(JSON.stringify(view)).not.toContain("fake-bank");
    await loses(db, 1_500);
    const { sum } = await page("ava");
    expect(sum).toMatchObject({ lost: 1_500, ready: 48_500 });
    expect(sum.kept - sum.lost - sum.owing - sum.drawn - sum.costs - sum.back - sum.fees - sum.less).toBe(sum.ready);
    // Nobody ever paid in these books, so the list of money rooms has no row for it.
    expect(await reads("noor", cashOutRow)).toBeNull();
  });

  it("isn't there for someone with no money room, nor while money is off, and read only presses nothing", async () => {
    await expect(page("kai")).rejects.toMatchObject({ status: 404 });
    expect(await page("lena")).toMatchObject({ can: false, owner: false });
    expect([
      (await ask("lena")).status,
      (await ask("kai")).status,
      (await ask("noor", {}, { production: true })).status,
      (await ask("noor", {}, { from: "https://other.test" })).status,
    ]).toEqual([404, 404, 404, 403]);
    // Where it goes and what is kept back are the owner's alone.
    for (const who of ["sam", "noor", "lena"] as const)
      expect([(await move(who)).status, (await keep(who, { costsCents: 0, backCents: 0 })).status], who).toEqual([
        404, 404,
      ]);
    expect([
      (await move("ava", undefined, { production: true })).status,
      (await keep("ava", { costsCents: 0, backCents: 0 }, { production: true })).status,
    ]).toEqual([404, 404]);
    expect([
      (await halt("noor", "anything", undefined, { production: true })).status,
      (await halt("lena", "anything")).status,
    ]).toEqual([404, 404]);
    const { load } = await import("../../../src/routes/staff/money/cash-out/+page.server.ts"),
      opens = (production: boolean) =>
        asRequest(db, async () => load(event("ava", {}, "GET", undefined, { production })));
    await expect(opens(true)).rejects.toMatchObject({ status: 404 });
    expect(await opens(false)).toMatchObject({ view: { sum: { ready: 50_000 } } });
    expect([
      await runs(),
      await open(),
      await lines(),
      await db.rukenWay.count(),
      await db.rukenReserve.count(),
    ]).toEqual([[], 0, [], 1, 0]);
  });

  it("takes only what a press can send", async () => {
    for (const body of [
      { cents: 0 },
      { cents: -5 },
      { cents: 1.5 },
      { cents: "20000" },
      { way: "" },
      { way: 7 },
      { code: "12345" },
      { alone: "no" },
      { more: true },
    ])
      expect((await ask("noor", body)).status, JSON.stringify(body)).toBe(400);
    for (const body of [
      { kind: "card" },
      { kind: "usdc" },
      { kind: "bank", address: WALLET },
      { kind: "bank", code: "" },
    ])
      expect((await move("ava", body)).status, JSON.stringify(body)).toBe(400);
    for (const body of [
      {},
      { costsCents: 1 },
      { costsCents: -1, backCents: 0 },
      { costsCents: 0.5, backCents: 0 },
      { costsCents: 0, backCents: 0, more: 1 },
    ])
      expect((await keep("ava", body)).status, JSON.stringify(body)).toBe(400);
    expect([await runs(), await open(), await lines()]).toEqual([[], 0, []]);
  });
});

describe("a cash-out", () => {
  it("is asked for by one person and agreed to by another, and then the hourly job sends it", async () => {
    expect(await ask("noor", { code: await wrongNumbers() })).toMatchObject({ status: 409, code: "wrong" });
    expect(await ask("noor")).toMatchObject({
      status: 200,
      done: false,
      view: {
        before: [],
        ask: {
          kind: "money_cash_out",
          seat: "own",
          mine: true,
          code: true,
          cents: 20_000,
          way: { kind: "bank", last4: "7781" },
        },
      },
    });
    expect(await ask("sam")).toMatchObject({ status: 409, says: "A cash-out is already waiting." });
    const { ask: waits } = await page("ava"),
      hour = () => asRequest(db, () => payHour(rootOf()));
    expect(waits).toMatchObject({ seat: "second", by: "noor", why: WHY });
    expect((await yes("noor", waits!.id)).status).toBe(404);
    expect((await answer("ava", waits!.id, { do: "yes" })).status).toBe(400);
    await hour();
    expect(await runs()).toEqual(["asked"]);
    expect((await yes("ava", waits!.id)).status).toBe(200);
    expect(await page("sam")).toMatchObject({
      ask: null,
      sum: { drawn: 0, ready: 50_000 },
      before: [
        { cents: 20_000, state: "next", by: "noor", yes: "ava", alone: false, way: { kind: "bank", last4: "7781" } },
      ],
    });
    expect(await lines()).toEqual([
      ["ask.make", "noor", WHY, false],
      ["cash_out.approve", "ava", null, false],
    ]);
    await hour();
    // Nobody knows its fee yet, so what Coinflow could take for it stays behind too.
    expect(await page()).toMatchObject({
      open: false,
      sum: { drawn: 20_000, fees: 3 * FIRST_FEE_CENTS, ready: 30_000 - FIRST_FEE_CENTS, owed: 30_000 },
      before: [{ state: "gone" }],
    });
    // It is on its way for sure, so the next one can be asked for.
    expect(await ask("noor", { cents: 10_000 })).toMatchObject({
      status: 200,
      view: { open: true, ask: { cents: 10_000 } },
    });
  });

  it("is stopped by one person until it is sent, with no numbers, and says so", async () => {
    const id = await cashAsked(db, idOf("noor"), 20_000);
    await yes("ava", id);
    const { id: run } = await db.payRun.findFirstOrThrow({ where: { askId: id } });
    for (const body of [
      { stop: true },
      { stop: true, why: " " },
      { stop: false, why: "No." },
      { stop: true, why: "No.", more: 1 },
    ])
      expect((await halt("sam", run, body)).status, JSON.stringify(body)).toBe(400);
    expect([
      (await halt("lena", run)).status,
      (await halt("sam", "nothing")).status,
      (await halt("sam", run, undefined, { from: "https://other.test" })).status,
    ]).toEqual([404, 404, 403]);
    expect(await halt("sam", run)).toMatchObject({
      status: 200,
      view: {
        open: false,
        holds: null,
        sum: { ready: 50_000 },
        before: [{ state: "stopped", why: "Rent is due first." }],
      },
    });
    expect((await lines()).at(-1)).toEqual(["cash_out.stop", "sam", "Rent is due first.", false]);
    expect((await halt("sam", run)).status).toBe(409);
    // One that is on its way can't be called back.
    await yes("ava", await cashAsked(db, idOf("noor"), 20_000));
    await asRequest(db, () => payHour(rootOf()));
    const { id: gone } = await db.payRun.findFirstOrThrow({ where: { kind: "ruken" }, orderBy: { createdAt: "desc" } });
    expect(await halt("sam", gone)).toMatchObject({
      status: 409,
      view: { before: [{ state: "gone" }, { state: "stopped" }] },
    });
  });

  it("doesn't say that it goes out next when it won't", async () => {
    await yes("ava", await cashAsked(db, idOf("noor"), 20_000));
    expect(await page()).toMatchObject({ open: true, holds: null, before: [{ state: "next" }] });
    await keep("ava", { costsCents: 30_001, backCents: 0 });
    expect(await page()).toMatchObject({ holds: "less" });
    await keep("ava", { costsCents: 0, backCents: 0 });
    await db.rukenWay.create({
      data: {
        id: "another",
        kind: "bank",
        token: "fake-bank:another",
        last4: "0002",
        byId: idOf("ava"),
        at: new Date(),
      },
    });
    expect(await page()).toMatchObject({ holds: "way", places: [{ id: "another" }] });
  });

  it("names the payout that Coinflow has to explain, and asks about it again at each ask", async () => {
    const at = new Date(Date.now() - 90 * 864e5),
      run = await db.payRun.create({
        data: {
          kind: "makers",
          period: "2025-01",
          state: "done",
          askId: "old",
          count: 1,
          totalCents: 1,
          listHash: "h",
          startsOn: at,
          createdById: idOf("ava"),
          createdAt: at,
        },
      });
    const { id } = await db.payout.create({
      data: {
        runId: run.id,
        userId: "fern",
        wayId: "gone",
        cents: 1,
        sentCents: 1,
        state: "failed",
        reason: "bank",
        sendingAt: at,
        endedAt: at,
        createdAt: at,
      },
    });
    await db.payoutCall.create({ data: { payoutId: id, what: "find", answer: "another:co-other", at } });
    expect(await page()).toMatchObject({ odd: [{ id, own: false }] });
    const find = spyOn(payoutsOf(rootOf()), "find").mockImplementation(async () => ({ down: true }));
    try {
      expect(await ask("noor")).toMatchObject({ status: 409, says: DOWN });
      find.mockImplementation(async () => ({ none: true }));
      expect(await ask("noor")).toMatchObject({ status: 200, view: { odd: [] } });
      expect(find.mock.calls).toEqual([[id], [id]]);
    } finally {
      find.mockRestore();
    }
  });

  it("can be more than a million dollars", async () => {
    // It is an amount, and there is only less ready.
    expect((await ask("noor", { cents: 150_000_000 })).status).toBe(409);
    expect((await ask("noor", { cents: 2 ** 31 })).status).toBe(400);
    expect(await keep("ava", { costsCents: 150_000_000, backCents: 0 })).toMatchObject({
      status: 200,
      view: { sum: { costs: 150_000_000, ready: 0 } },
    });
  });

  it("isn't the owner's own to agree to while somebody else could, whatever their page said", async () => {
    expect(await ask("ava", { alone: true })).toMatchObject({
      status: 200,
      done: false,
      view: { alone: false, ask: { seat: "own" } },
    });
    expect((await yes("ava", (await page("ava")).ask!.id)).status).toBe(404);
    expect(await runs()).toEqual(["asked"]);
  });

  it("is one press for an owner who is truly alone", async () => {
    await only("ava");
    expect((await page("ava")).alone).toBe(true);
    expect(await ask("ava", { alone: true })).toMatchObject({
      status: 200,
      done: true,
      view: { ask: null, before: [{ state: "next", by: "ava", yes: "ava", alone: true }] },
    });
    expect(await lines()).toEqual([
      ["ask.make", "ava", WHY, false],
      ["cash_out.approve", "ava", WHY, true],
    ]);
  });

  it("never takes more than is ready, at the ask and at the yes", async () => {
    expect(await ask("noor", { cents: 50_001 })).toMatchObject({
      status: 409,
      says: expect.stringMatching(/^Only \$500/),
      view: { ask: null },
    });
    await ask("noor", { cents: 50_000 });
    await loses(db, 40_000);
    const { id } = (await page("ava")).ask!;
    expect(await yes("ava", id)).toMatchObject({ status: 409, says: expect.stringMatching(/^Only \$100/) });
    // The ask is over then, so a smaller one can be asked for at once.
    expect([await runs(), (await page()).ask]).toEqual([["stopped"], null]);
    expect((await ask("noor", { cents: 10_000 })).status).toBe(200);
  });

  it("asks for nothing while Coinflow doesn't answer, and a yes waits for it", async () => {
    const id = await cashAsked(db, idOf("noor"), 20_000);
    held.mockImplementation(async () => ({ down: true }));
    expect(await yes("ava", id)).toMatchObject({ status: 409, says: DOWN });
    expect([await runs(), await open()]).toEqual([["asked"], 1]);
    expect((await answer("ava", id, { do: "no", why: "Rent is due first." })).status).toBe(200);
    expect(await page()).toMatchObject({ ask: null, no: { by: "ava", why: "Rent is due first." }, before: [] });
    expect(await ask("noor")).toMatchObject({ status: 409, says: DOWN });
    expect(await runs()).toEqual(["stopped"]);
  });

  it.each(leaves)(
    "isn't agreed to once whoever asked for it %s: it ends, and somebody else asks",
    async (_, tick, goes) => {
      if (tick) here.noor = await atWork(db, idOf("noor"), "help", ["money"]);
      const id = await cashAsked(db, idOf("noor"), 20_000);
      await goes(db, idOf("noor"));
      expect(await yes("ava", id)).toMatchObject({ status: 409, says: LEFT });
      expect([await runs(), await open(), await lines()]).toEqual([
        ["stopped"],
        0,
        [["ask.take_back", "ava", LEFT, false]],
      ]);
      expect(await ask("sam")).toMatchObject({ status: 200, view: { ask: { seat: "own" } } });
      expect((await yes("ava", (await page("ava")).ask!.id)).status).toBe(200);
    },
  );

  it.each(leaves)(
    "isn't agreed to when whoever asked for it %s while Coinflow is asked, right before the yes itself",
    async (_, tick, goes) => {
      if (tick) here.noor = await atWork(db, idOf("noor"), "help", ["money"]);
      const id = await cashAsked(db, idOf("noor"), 20_000);
      held.mockImplementationOnce(async () => {
        await goes(db, idOf("noor"));
        return { readyCents: 1_000_000, comingCents: 0, owedCents: 0 };
      });
      expect(await yes("ava", id)).toMatchObject({ status: 409, says: LEFT });
      expect([held.mock.calls.length, await runs(), await open(), await lines()]).toEqual([1, ["asked"], 1, []]);
      // The next yes finds them gone at once, and takes the ask back.
      expect(await yes("ava", id)).toMatchObject({ status: 409, says: LEFT });
      expect([held.mock.calls.length, await runs(), await open()]).toEqual([1, ["stopped"], 0]);
    },
  );

  it("is agreed to when whoever asked for it has another job that can ask for it too", async () => {
    const id = await cashAsked(db, idOf("noor"), 20_000);
    await atWork(db, idOf("noor"), "lead");
    expect((await yes("ava", id)).status).toBe(200);
    expect(await runs()).toEqual(["approved"]);
  });

  it("can be taken back, and then nobody said no to it", async () => {
    const id = await cashAsked(db, idOf("noor"), 20_000);
    expect((await answer("noor", id, { do: "take-back" })).status).toBe(200);
    expect(await page()).toMatchObject({ ask: null, no: null, before: [], sum: { ready: 50_000 } });
    expect(await runs()).toEqual(["stopped"]);
  });

  it("is asked for once when two people press at one moment", async () => {
    const both = await Promise.all((["noor", "sam"] as const).map(who => ask(who)));
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect([await runs(), await open(), (await lines()).length]).toEqual([["asked"], 1, 1]);
  });

  it("keeps the cash-out and its ask, or neither", async () => {
    let stops = 0;
    while (
      stops < 10 &&
      (await ask("noor", {}, { on: stoppingAt(db, stops + 1) }).then(
        ({ status }) => status !== 200,
        () => true,
      ))
    ) {
      stops++;
      expect([await runs(), await open(), await lines()]).toEqual([[], 0, []]);
    }
    expect(stops).toBeGreaterThan(2);
    expect(await runs()).toEqual(["asked"]);
  });
});

describe("where it goes", () => {
  it("is changed by the owner and a second person, who reads the whole address, and it is in no line of the record", async () => {
    expect(await move("ava", { kind: "usdc", address: WALLET.slice(0, -1) })).toMatchObject({
      status: 409,
      says: "That isn't a wallet address. Copy it again.",
      view: { ways: [] },
    });
    expect(await move("ava", { kind: "usdc", address: WALLET, code: await wrongNumbers() })).toMatchObject({
      status: 409,
      code: "wrong",
    });
    expect(await move("ava", { kind: "usdc", address: WALLET })).toMatchObject({
      status: 200,
      done: false,
      view: {
        places: [{ kind: "bank" }],
        ways: [{ kind: "money_way", seat: "own", way: { kind: "usdc", last4: "eAed" } }],
      },
    });
    expect((await move("ava", { kind: "usdc", address: WALLET })).status).toBe(409);
    const [waits] = (await page("noor")).ways;
    expect(waits).toMatchObject({ seat: "second", by: "ava", address: WALLET });
    // Whoever only reads gets its last four, and the owner who asked reads it again.
    const lena = await page("lena");
    expect(lena.ways).toMatchObject([{ seat: "job", address: null, way: { kind: "usdc", last4: "eAed" } }]);
    expect(JSON.stringify(lena)).not.toContain(WALLET);
    expect((await page("ava")).ways[0]!.address).toBe(WALLET);
    expect((await answer("ava", waits!.id, { do: "yes" })).status).toBe(404);
    expect((await answer("noor", waits!.id, { do: "yes" })).status).toBe(200);
    const after = await page();
    expect(after).toMatchObject({
      ways: [],
      places: [
        { id: BANK, kind: "bank" },
        { kind: "usdc", last4: "eAed" },
      ],
    });
    expect(JSON.stringify(after)).not.toContain(WALLET);
    expect(await lines()).toEqual([
      ["ask.make", "ava", WHERE, false],
      ["cash_out.way", "noor", null, false],
    ]);
    expect(JSON.stringify([await db.staffRecord.findMany(), await db.staffAsk.findMany()])).not.toContain(WALLET);
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: waits!.id } })).payload).toMatchObject({
      last4: "eAed",
      first: [],
    });
    expect(await db.rukenWay.findFirstOrThrow({ where: { kind: "usdc" } })).toMatchObject({ address: WALLET });
    expect(await ask("noor", { way: after.places[1]!.id })).toMatchObject({
      status: 200,
      view: { ask: { way: { kind: "usdc", last4: "eAed" } } },
    });
  });

  it("keeps only the last four of a place that was told no or taken back", async () => {
    for (const [who, body] of [
      ["noor", { do: "no", why: "Not ours." }],
      ["ava", { do: "take-back" }],
    ] as const) {
      await move("ava", { kind: "usdc", address: WALLET });
      expect((await answer(who, (await page("ava")).ways[0]!.id, body)).status).toBe(200);
    }
    expect((await db.staffAsk.findMany()).map(({ payload }) => payload)).toEqual(
      Array(2).fill({ network: "Base", last4: "eAed", first: [] }),
    );
  });

  it("logs nothing of an address that couldn't be saved", async () => {
    const { PUT } = await import("../../../src/routes/api/staff/money/way/+server.ts"),
      log = spyOn(console, "error").mockImplementation(() => {}),
      body = { kind: "usdc", address: WALLET, code: await fresh("ava"), alone: false };
    try {
      const failed = await asRequest(stoppingAt(db, 1), async () => PUT(event("ava", {}, "PUT", body))).then(
        () => "kept",
        (error: Error) => [error.message, error.stack, error.cause].join(" "),
      );
      expect(failed).toContain("Where Ruken's money goes wasn't saved");
      expect(failed + JSON.stringify(log.mock.calls)).not.toContain(WALLET);
    } finally {
      log.mockRestore();
    }
    expect([await open(), await lines()]).toEqual([0, []]);
  });

  it("isn't changed by a yes once whoever asked isn't the owner any more", async () => {
    await move("ava", { kind: "usdc", address: WALLET });
    const [waits] = (await page("noor")).ways;
    await atWork(db, idOf("ava"), "lead");
    expect(await answer("noor", waits!.id, { do: "yes" })).toMatchObject({ status: 409, says: LEFT });
    expect([await open(), await db.rukenWay.count({ where: { kind: "usdc" } })]).toEqual([0, 0]);
  });

  it("ends a cash-out to the place before it", async () => {
    const id = await cashAsked(db, idOf("noor"), 20_000);
    expect((await move("ava")).status).toBe(200);
    expect((await answer("noor", (await page()).ways[0]!.id, { do: "yes" })).status).toBe(200);
    expect(await yes("ava", id)).toMatchObject({ status: 409, says: MOVED });
    expect(await runs()).toEqual(["stopped"]);
    expect(await ask("noor")).toMatchObject({ status: 409, says: MOVED });
  });

  it("is one press for an owner who is truly alone", async () => {
    await only("ava");
    expect(await move("ava", { kind: "usdc", address: WALLET, alone: true })).toMatchObject({
      status: 200,
      done: true,
      view: { ways: [], places: [{ kind: "bank" }, { kind: "usdc" }] },
    });
    expect((await lines()).map(([action, , , alone]) => [action, alone])).toEqual([
      ["ask.make", false],
      ["cash_out.way", true],
    ]);
  });
});

it("keeps back what the owner says, once for each change, and says how much is short of it", async () => {
  expect(await keep("ava", { costsCents: 20_000, backCents: 5_000 })).toMatchObject({
    status: 200,
    view: { sum: { costs: 20_000, back: 5_000, ready: 25_000, short: 0 } },
  });
  expect((await keep("ava", { costsCents: 20_000, backCents: 5_000 })).status).toBe(200);
  expect([await db.rukenReserve.count(), await lines()]).toEqual([1, [["cash_out.keep", "ava", null, false]]]);
  expect(await ask("noor", { cents: 25_001 })).toMatchObject({ status: 409 });
  expect(await keep("ava", { costsCents: 60_000, backCents: 0 })).toMatchObject({
    view: { sum: { ready: 0, short: 10_000 } },
  });
  expect((await ask("noor", { cents: 1 })).status).toBe(409);
});
