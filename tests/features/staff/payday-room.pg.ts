import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn, type Mock } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { addMonths, monthOf as thisMonth, paydayOf } from "../../../src/features/money/calendar.ts";
import type { Says } from "../../../src/features/money/looks.ts";
import { askAbout, askAboutRefused, payHour } from "../../../src/features/money/payday.ts";
import type { Payouts } from "../../../src/features/money/ports.ts";
import { inLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { paydayRoom, paydayRow, staffLoad, whoRoom, type Access } from "../../../src/features/staff/staff.ts";
import type { CoinflowSays } from "../../../src/features/staff/rooms/asks.browser.ts";
import type { PayoutAnswer } from "../../../src/features/staff/rooms/lost-pay.browser.ts";
import type { PaydayView, SeenList, StartAnswer } from "../../../src/features/staff/rooms/payday.browser.ts";
import { monthOf } from "../../../src/features/staff/views.ts";
import { asRequest, stoppingAt } from "../../support/books.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../../support/code-app.ts";
import { empty } from "../../support/empty.ts";
import { lastMonth, listed, lostPay, owing } from "../../support/payday.ts";
import { atWork, leaves, LEFT } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The staff's payday page: last month is final, and someone starts its payday, someone else says yes, and anyone of them stops it.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("payday" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const rootOf = (production = false) =>
  ({ auth: { baseURL: origin, secret: "test", production }, staff: { sealKey } }) as unknown as App.Locals["root"];
let held: Mock<Payouts["held"]>, found: Mock<Payouts["find"]>;
const holds = (readyCents: number) =>
  held.mockImplementation(async () => ({ readyCents, comingCents: 0, owedCents: 0 }));
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
  held = spyOn(payoutsOf(rootOf()), "held");
  found = spyOn(payoutsOf(rootOf()), "find");
}, 60_000);
afterAll(async () => {
  held?.mockRestore();
  found?.mockRestore();
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await empty(db, "StaffRecord");
  await db.staffSwitch.deleteMany();
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
  await codeApps(db, ...people.map(idOf));
  holds(1_000_000);
  found.mockReset().mockImplementation(async () => ({ none: true }));
});

const LAST = lastMonth(),
  DAY = paydayOf(LAST),
  PAY = monthOf(LAST + "-15", "en") + "'s pay.",
  WHY = "The bank is closed.",
  FRESH = "Someone changed this while you had it open. This is how it is now.";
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
const page = (who: Who = "noor", list: string | null = null, payout: string | null = null): Promise<PaydayView> =>
  reads(who, access => paydayRoom(access, list, payout));
type Said = { status: number; says?: string; code?: string; short?: object } & Partial<StartAnswer> &
  Partial<PaydayView> &
  Partial<PayoutAnswer>;
async function said(response: Response): Promise<Said> {
  const raw = await response.text();
  return { status: response.status, ...(raw ? JSON.parse(raw) : {}) };
}
/** With the list that the page shows at that moment, unless the body has another. */
async function start(
  who: Who,
  body: object = {},
  { on = db, ...more }: NonNullable<Parameters<typeof event>[4]> & { on?: Parameters<typeof asRequest>[0] } = {},
) {
  const { POST } = await import("../../../src/routes/api/staff/money/payday/+server.ts"),
    whole = { code: await numbersNow(), alone: false, list: await shown(), ...body };
  return said(await asRequest(on, async () => POST(event(who, {}, "POST", whole, more))));
}
async function stop(who: Who, run: string, body: object = { stop: true, why: WHY }) {
  const { PUT } = await import("../../../src/routes/api/staff/money/payday/[run=id]/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, { run }, "PUT", body))));
}
async function about(who: Who, payout: string, body: object = { look: true }) {
  const { PUT } = await import("../../../src/routes/api/staff/money/payouts/[payout=id]/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, { payout }, "PUT", body))));
}
async function answer(who: Who, id: string, body: object) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  return said(await asRequest(db, async () => PUT(event(who, { id }, "PUT", body))));
}
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const seen = ({ count, cents, hash }: SeenList): SeenList => ({ count, cents, hash });
/** What the page says can be started now. With nothing to start it is a list of nobody. */
const shown = async () => seen((await page()).next ?? { count: 0, cents: 0, hash: "0".repeat(64) });
const yes = async (list: SeenList, steps = 0) => ({ do: "yes", code: await numbersNow(steps), list });
const lines = async (day = DAY) =>
  (
    await db.staffRecord.findMany({
      where: { subjectKind: "payday", subjectId: day },
      orderBy: [{ at: "asc" }, { action: "asc" }],
    })
  ).map(({ action, actorId, why, doneAlone }) => [action, people.find(who => idOf(who) === actorId), why, doneAlone]);
const runs = async () => (await db.payRun.findMany({ orderBy: { createdAt: "asc" } })).map(({ state }) => state);
/** Two people that can be paid. */
const two = () => owing(db, ["fern", 90_000], ["moss", 40_000]);
/** One payout's money went, or was refused by the bank, or came back from it. */
async function goes(userId: string, to: "sending" | "sent" | "failed" | "returned") {
  const { id, cents } = await db.payout.findFirstOrThrow({ where: { userId, state: "ready" } }),
    at = new Date();
  await db.payout.update({ where: { id }, data: { state: "sending", sentCents: cents, sendingAt: at } });
  // What a bank refused or sent back is owed again, so only these two leave the books changed.
  if (to === "sending" || to === "sent")
    await asRequest(db, () =>
      inLedger(tx =>
        postEntry(tx, {
          key: `payout:${id}:start`,
          period: thisMonth(Date.now()),
          kind: "transfer",
          lines: [
            [`maker:${userId}:payable`, BigInt(cents)],
            ["payouts:sending", -BigInt(cents)],
          ],
        }),
      ),
    );
  if (to === "sent" || to === "returned")
    await db.payout.update({ where: { id }, data: { state: "sent", sentAt: at, providerId: "co-" + userId } });
  if (to === "failed" || to === "returned")
    await db.payout.update({ where: { id }, data: { state: to, reason: "bank", endedAt: at } });
  return id;
}
/** Runs it without what it logs. */
async function quietly<T>(work: () => Promise<T>): Promise<T> {
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    return await work();
  } finally {
    log.mockRestore();
  }
}

describe("the page before anybody starts it", () => {
  it("says who is paid how much, and why the others aren't", async () => {
    await owing(db, ["fern", 90_000], ["moss", 40_000], ["tiny", 500], ["lost", 3_000]);
    await db.payoutPerson.update({ where: { userId: "lost" }, data: { tax: "fix" } });
    const view = await page();
    expect(view).toMatchObject({
      can: true,
      alone: false,
      state: "ready",
      day: DAY,
      month: LAST,
      waitsFor: null,
      off: false,
      run: null,
      ask: null,
      before: [],
      owed: { all: 133_500, least: 2_500, held: 0, small: { n: 1, cents: 500 }, cant: { n: 1, cents: 3_000 } },
      next: { count: 2, cents: 130_000, refused: 0 },
    });
    expect(view.people).toEqual(
      [
        ["fern", 90_000],
        ["moss", 40_000],
      ].map(([name, cents]) => ({
        name,
        cents,
        state: "ready",
        reason: null,
        way: { kind: "bank", last4: "4417" },
        twice: false,
      })) as PaydayView["people"],
    );
    // Neither a bank's token nor anyone's id is on it.
    expect(JSON.stringify(view)).not.toMatch(/fake-bank|way-of/);
  });

  it("waits for a month that is final, and starts nothing before", async () => {
    const { books } = await two();
    await books.clear();
    await books.close(LAST);
    expect(await page()).toMatchObject({
      state: "not-yet",
      day: null,
      waitsFor: LAST,
      next: null,
      owed: null,
      people: [],
    });
    expect(await start("noor")).toMatchObject({ status: 409, says: "No month is final yet." });
    expect([await runs(), await reads("noor", paydayRow)]).toEqual([[], null]);
  });

  it("says that payouts are off in Set up", async () => {
    await two();
    await db.staffSwitch.create({ data: { name: "payouts", off: true, why: "", byId: idOf("ava"), at: new Date() } });
    expect((await page()).off).toBe(true);
  });

  it("isn't there for someone with no money room, nor while money is off, and read only starts nothing", async () => {
    await two();
    await expect(page("kai")).rejects.toMatchObject({ status: 404 });
    expect((await page("lena")).can).toBe(false);
    expect([
      (await start("lena")).status,
      (await start("noor", {}, { production: true })).status,
      (await start("noor", {}, { from: "https://other.test" })).status,
      (await start("noor", { alone: "no" })).status,
      (await start("noor", { list: null })).status,
    ]).toEqual([404, 404, 403, 400, 400]);
    expect(await runs()).toEqual([]);
  });
});

describe("starting a payday", () => {
  it("asks for a second yes, and only someone else's to the list they saw counts", async () => {
    const { books } = await two(),
      before = await books.accounts();
    expect(await start("noor", { code: await wrongNumbers() })).toMatchObject({ status: 409, code: "wrong" });
    expect(await start("noor")).toMatchObject({
      status: 200,
      done: false,
      notAsked: 0,
      view: {
        state: "asked",
        run: { by: "noor", mine: true, went: { n: 0, cents: 0 }, yes: null, ended: null },
        ask: { seat: "own", day: DAY, n: 2, cents: 130_000 },
      },
    });
    expect(await start("sam")).toMatchObject({ status: 409, says: "This payday was already started." });
    const { ask } = await page("ava"),
      list = { count: ask!.n, cents: ask!.cents, hash: ask!.hash };
    expect(ask).toMatchObject({ kind: "money_payday", seat: "second", by: "noor", why: PAY, code: true });
    expect((await answer("noor", ask!.id, await yes(list, 1))).status).toBe(404);
    expect((await answer("ava", ask!.id, { do: "yes", code: await numbersNow() })).status).toBe(400);
    expect(await answer("ava", ask!.id, await yes({ ...list, cents: list.cents - 1 }))).toMatchObject({
      status: 409,
      says: "The list changed since you saw it. Look at it again.",
    });
    expect(await runs()).toEqual(["asked"]);
    // The numbers of a yes that didn't count can be used again.
    expect((await answer("ava", ask!.id, await yes(list))).status).toBe(200);
    expect(await page("sam")).toMatchObject({
      state: "approved",
      ask: null,
      next: null,
      run: { by: "noor", mine: false, yes: { by: "ava", mine: false, alone: false } },
    });
    expect(await lines()).toEqual([
      ["ask.make", "noor", PAY, false],
      ["payday.approve", "ava", null, false],
    ]);
    // Nothing is sent by a yes.
    expect([await books.accounts(), await db.payout.count({ where: { state: "ready" } })]).toEqual([before, 2]);
  });

  it("is one press for someone alone, also with their own pay on it, and only for the list they saw", async () => {
    await owing(db, [idOf("noor"), 90_000]);
    await only("noor");
    const { alone, next } = await page();
    expect(alone).toBe(true);
    expect(await start("noor", { alone: true, list: { ...seen(next!), count: 3 } })).toMatchObject({
      status: 409,
      says: "The list changed since you saw it. Look at it again.",
    });
    expect([await runs(), await db.staffAsk.count({ where: { kind: "money_payday", answer: null } })]).toEqual([[], 0]);
    expect(await start("noor", { alone: true, list: seen(next!) })).toMatchObject({
      status: 200,
      done: true,
      view: { state: "approved", run: { yes: { by: "noor", mine: true, alone: true } } },
    });
    expect(await lines()).toEqual([
      ["ask.make", "noor", PAY, false],
      ["payday.approve", "noor", PAY, true],
    ]);
  });

  it("isn't started with another list than the page showed, also when somebody else has to say yes to it", async () => {
    await owing(db, ["fern", 80_000], ["moss", 40_000]);
    const list = await shown();
    await two();
    expect(await start("noor", { list })).toMatchObject({
      status: 409,
      says: "The list changed since you saw it. Look at it again.",
      view: { state: "ready", run: null, ask: null, next: { count: 2, cents: 130_000 } },
    });
    expect([
      await runs(),
      await db.staffAsk.count({ where: { kind: "money_payday", answer: null } }),
      await lines(),
    ]).toEqual([[], 0, []]);
    expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 2, cents: 130_000 } } });
  });

  it("starts once when two people press at one moment", async () => {
    await two();
    const list = await shown(),
      both = await Promise.all((["noor", "sam"] as const).map(who => start(who, { list })));
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(both.find(({ status }) => status === 409)?.says).toBe("This payday was already started.");
    expect([
      await runs(),
      await db.staffAsk.count({ where: { kind: "money_payday", answer: null } }),
      (await lines()).length,
    ]).toEqual([["asked"], 1, 1]);
  });

  it("says how much is missing, and that Coinflow didn't answer", async () => {
    await two();
    holds(100_000);
    expect(await start("noor")).toMatchObject({
      status: 409,
      short: { has: 100_000, needs: 130_000 },
      view: { state: "ready" },
    });
    held.mockImplementation(async () => ({ down: true }));
    expect(await start("noor")).toMatchObject({ status: 409, says: "Coinflow didn't answer. Try again." });
    expect([await runs(), await lines()]).toEqual([[], []]);
  });

  it("keeps the list and its ask, or neither", async () => {
    await two();
    let stops = 0;
    while (
      stops < 10 &&
      (await start("noor", {}, { on: stoppingAt(db, stops + 1) }).then(
        ({ status }) => status !== 200,
        () => true,
      ))
    ) {
      stops++;
      expect([
        await runs(),
        await db.staffAsk.count({ where: { kind: "money_payday", answer: null } }),
        await lines(),
      ]).toEqual([[], 0, []]);
    }
    // The list, the ask and its line at least.
    expect(stops).toBeGreaterThan(2);
    expect(await runs()).toEqual(["asked"]);
  });

  it("takes the place of an older month's list, and says so in the record", async () => {
    const { books } = await two(),
      older = addMonths(LAST, -1);
    await books.clear();
    await books.final(older, ["fern", 90_000]);
    expect((await start("noor")).status).toBe(200);
    await books.final(LAST, ["moss", 40_000]);
    expect(await page("sam")).toMatchObject({
      state: "ready",
      day: DAY,
      next: { count: 2, cents: 130_000 },
      before: [{ day: paydayOf(older), state: "asked" }],
    });
    expect(await start("sam")).toMatchObject({ status: 200, view: { state: "asked", day: DAY } });
    expect([await runs(), await db.staffAsk.count({ where: { kind: "money_payday", answer: null } })]).toEqual([
      ["stopped", "asked"],
      1,
    ]);
    expect(await lines(paydayOf(older))).toEqual([
      ["ask.make", "noor", monthOf(older + "-15", "en") + "'s pay.", false],
      ["payday.stop", "sam", `The list for ${monthOf(LAST + "-15", "en")} took its place`, false],
    ]);
  });
});

describe("ending a payday", () => {
  it("ends the list with a no and with a take-back, and a new one can start each time", async () => {
    await two();
    const { askId: first, runId } = await listed(db, idOf("noor"));
    expect((await answer("ava", first, { do: "no", why: "Moss has two accounts." })).status).toBe(200);
    expect(await page()).toMatchObject({
      state: "stopped",
      next: { count: 2 },
      run: { ended: { by: "ava", person: true, why: "Moss has two accounts." } },
      before: [{ id: runId, state: "stopped" }],
    });
    const { askId: second } = await listed(db, idOf("noor"));
    expect((await answer("noor", second, { do: "take-back" })).status).toBe(200);
    expect(await page()).toMatchObject({
      state: "stopped",
      run: { ended: { by: "noor", person: true, why: "It was taken back" } },
    });
    expect([await runs(), (await start("noor")).status]).toEqual([["stopped", "stopped"], 200]);
  });

  it("is one person's press while it waits, and it takes the ask back", async () => {
    await two();
    const { askId, runId } = await listed(db, idOf("noor"));
    expect([
      (await stop("lena", runId)).status,
      (await stop("sam", runId, { stop: true, why: " " })).status,
      (await stop("sam", "x".repeat(24))).status,
    ]).toEqual([404, 400, 404]);
    expect(await stop("sam", runId)).toMatchObject({
      status: 200,
      state: "stopped",
      run: { went: { n: 0 }, onWay: 0, ended: { by: "sam", person: true, why: WHY } },
      next: { count: 2 },
    });
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: askId } })).answer).toBe("taken_back");
    expect(await stop("ava", runId)).toMatchObject({ status: 409, says: FRESH, view: { state: "stopped" } });
    expect(await lines()).toEqual([["payday.stop", "sam", WHY, false]]);
  });

  it("leaves what is on its way, and says how many", async () => {
    await two();
    const { askId, runId, list } = await listed(db, idOf("noor"));
    expect((await answer("ava", askId, await yes(list))).status).toBe(200);
    await goes("fern", "sending");
    expect(await page()).toMatchObject({ state: "sending", run: { went: { n: 1, cents: 90_000 }, onWay: 1 } });
    expect(await stop("noor", runId)).toMatchObject({
      status: 200,
      state: "stopped",
      run: { went: { n: 1, cents: 90_000 }, onWay: 1 },
    });
    expect((await db.staffRecord.findFirstOrThrow({ where: { action: "payday.stop" } })).detail).toEqual({
      leftOut: 1,
      sending: 1,
    });
    // Fern's pay is still out, so only Moss is on the next one. The one that stopped can still be read.
    expect((await page()).people.map(({ name }) => name)).toEqual(["moss"]);
    expect(await page("lena", runId)).toMatchObject({
      state: "stopped",
      owed: null,
      next: null,
      people: [
        { name: "fern", state: "sending" },
        { name: "moss", state: "left_out", reason: "stopped" },
      ],
    });
  });
});

describe("from the start to the last payout", () => {
  /** The payday itself, or now when that is over. */
  const onTheDay = () => new TestClock(new Date(Math.max(Date.now(), Date.parse(DAY + "T18:00:00Z"))).toISOString());
  /** One hour of the job that sends. */
  const hour = (clock = onTheDay()) => asRequest(db, () => payHour(rootOf(), clock));
  const stand = async () => (await db.payout.findMany()).map(({ state }) => state).sort();
  /** Noor started it, and this is what Ava sees. */
  async function started() {
    await owing(db, ["birch", 90_000], ["cedar", 40_000]);
    expect((await start("noor")).status).toBe(200);
    const { ask, run } = await page("ava");
    return { ask: ask!.id, run: run!.id, list: { count: ask!.n, cents: ask!.cents, hash: ask!.hash } };
  }

  it("is a start, a yes and an hour, and Coinflow says the rest", async () => {
    const { ask, list } = await started(),
      clock = onTheDay();
    expect(await hour(clock)).toMatchObject({ did: { sends: { sent: 0 } }, failed: [] });
    expect(await stand()).toEqual(["ready", "ready"]);
    expect((await answer("ava", ask, await yes(list))).status).toBe(200);
    expect(await hour(clock)).toMatchObject({
      did: { sends: { sent: 2, refused: 0, unsure: 0, errors: 0, left: 0 } },
      failed: [],
    });
    expect([await stand(), await runs()]).toEqual([["sent", "sent"], ["done"]]);
    found.mockImplementation(async key => ({ id: "fake:payout:" + key, status: "paid", feeCents: 25 }));
    clock.advance(10 * 60_000);
    expect(await hour(clock)).toMatchObject({ did: { sends: { sent: 0 }, looks: { moved: 2 } }, failed: [] });
    expect(await page()).toMatchObject({
      state: "done",
      lost: [],
      run: { went: { n: 2, cents: 130_000 }, onWay: 0 },
      people: [
        { name: "birch", state: "paid" },
        { name: "cedar", state: "paid" },
      ],
    });
    expect(await db.journalEntry.count({ where: { idempotencyKey: { endsWith: ":sent" } } })).toBe(2);
  });

  it("keeps a yes from while payouts are off, and sends when they are on again", async () => {
    const { ask, list } = await started(),
      turned = (off: boolean) =>
        db.staffSwitch.upsert({
          where: { name: "payouts" },
          create: { name: "payouts", off, why: "", byId: idOf("ava"), at: new Date() },
          update: { off },
        });
    await turned(true);
    expect((await answer("ava", ask, await yes(list))).status).toBe(200);
    await hour();
    expect([await stand(), await runs(), (await page()).off]).toEqual([["ready", "ready"], ["approved"], true]);
    await turned(false);
    await hour();
    expect([await stand(), await runs()]).toEqual([["sent", "sent"], ["done"]]);
  });

  // How long after the yes the stop is pressed. Below zero it is first.
  it.each([-150, -40, -10, 0, 10, 40, 150])(
    "always ends stopped when somebody stops it %d ms after the yes",
    async ms => {
      const { ask, run, list } = await started(),
        body = await yes(list);
      const [said, stopped] = await Promise.all([
        Bun.sleep(Math.max(-ms, 0)).then(() => answer("ava", ask, body)),
        Bun.sleep(Math.max(ms, 0)).then(() => stop("sam", run)),
      ]);
      expect([200, 404, 409]).toContain(said.status);
      expect([stopped.status, await runs(), await stand()]).toEqual([200, ["stopped"], ["left_out", "left_out"]]);
      expect((await lines()).some(([action]) => action === "payday.approve")).toBe(said.status === 200);
      await hour();
      expect(await stand()).toEqual(["left_out", "left_out"]);
    },
  );

  it.each(leaves)(
    "isn't started by a yes once whoever asked for it %s: its list ends, and somebody else asks",
    async (_, tick, goes) => {
      if (tick) here.noor = await atWork(db, idOf("noor"), "help", ["money"]);
      await two();
      const { askId, list } = await listed(db, idOf("noor")),
        body = await yes(list);
      await goes(db, idOf("noor"));
      expect(await answer("ava", askId, body)).toMatchObject({ status: 409, says: LEFT });
      expect([
        await runs(),
        await stand(),
        (await db.staffAsk.findUniqueOrThrow({ where: { id: askId } })).answer,
      ]).toEqual([["stopped"], ["left_out", "left_out"], "taken_back"]);
      expect(await start("sam")).toMatchObject({ status: 200, view: { ask: { seat: "own" } } });
      expect((await answer("ava", (await page("ava")).ask!.id, body)).status).toBe(200);
    },
  );

  it("is started when whoever asked for it has another job that can ask for it too", async () => {
    await two();
    const { askId, list } = await listed(db, idOf("noor"));
    await atWork(db, idOf("noor"), "lead");
    expect((await answer("ava", askId, await yes(list))).status).toBe(200);
    expect(await runs()).toEqual(["approved"]);
  });

  it("sends nothing more once somebody stops it in the middle of the hour", async () => {
    const { ask, run, list } = await started(),
      sends: string[] = [],
      stops: number[] = [];
    expect((await answer("ava", ask, await yes(list))).status).toBe(200);
    const send = spyOn(payoutsOf(rootOf()), "send").mockImplementation(async ({ key }) => {
      stops.push((await stop("sam", run)).status);
      sends.push(key);
      return { sent: "fake:payout:" + key };
    });
    try {
      await hour();
    } finally {
      send.mockRestore();
    }
    expect([stops, sends.length, await runs(), await stand()]).toEqual([[200], 1, ["stopped"], ["left_out", "sent"]]);
  });
});

describe("a payout nobody can explain", () => {
  const WROTE = "It wrote to us on Monday.",
    CHANGED = "Coinflow's answer changed since this was asked, so it doesn't count. Look at it again.";
  const says = async (coinflowSays: CoinflowSays, more: object = {}, steps = 0) => ({
    coinflowSays,
    reference: coinflowSays === "not_sent" ? null : "co-77",
    why: WROTE,
    code: await numbersNow(steps),
    alone: false,
    search: "none",
    ...more,
  });
  const stateOf = async (id: string) => (await db.payout.findUniqueOrThrow({ where: { id } })).state;
  /** Someone wrote down what Coinflow answered, and it waits. */
  async function asked(id: string, coinflowSays: CoinflowSays = "arrived", more: object = {}) {
    const { status, done, pay } = await about("noor", id, await says(coinflowSays, more));
    expect([status, done, pay?.state, pay?.ask?.seat]).toEqual([200, false, "asked", "own"]);
    return pay!.ask!.id;
  }
  const finds = (status: Says) => found.mockImplementation(async key => ({ id: "co:" + key, status, feeCents: 25 }));
  /** Coinflow's search said this so many days ago, and says it still. */
  async function searched(id: string, days: number, status: Says) {
    finds(status);
    await asRequest(db, () => askAbout(rootOf(), id, new TestClock(new Date(Date.now() - days * 864e5).toISOString())));
  }

  it("is on the page, and asking Coinflow again writes down what it says", async () => {
    const { id } = await lostPay(db, "wren");
    expect((await page()).lost).toMatchObject([
      {
        id,
        name: "wren",
        cents: 50_000,
        state: "asking-coinflow",
        can: ["arrived", "not_sent", "came_back"],
        alone: false,
        ask: null,
        search: "none",
        held: false,
      },
    ]);
    expect((await page("lena")).lost).toMatchObject([{ id, can: [], alone: false }]);
    expect([
      (await about("lena", id)).status,
      (await about("noor", "x".repeat(24))).status,
      (await about("noor", id, { look: true, why: WROTE })).status,
      found.mock.calls.length,
    ]).toEqual([404, 404, 400, 0]);
    expect(await about("noor", id)).toMatchObject({ status: 200, same: true, pay: { state: "asking-coinflow" } });
    found.mockImplementation(async () => ({ down: true }));
    expect(await about("noor", id)).toMatchObject({
      status: 409,
      says: "Coinflow didn't answer. Try again. Nothing was written down.",
      pay: { state: "asking-coinflow" },
    });
    finds("paid");
    expect(await about("noor", id)).toMatchObject({
      status: 200,
      same: false,
      pay: { state: "arrived", can: ["came_back"] },
    });
    expect([await stateOf(id), (await page()).lost]).toEqual(["paid", []]);
    expect(
      (await db.staffRecord.findMany({ where: { subjectKind: "payout", subjectId: id }, orderBy: { at: "asc" } })).map(
        ({ action, detail }) => [action, detail],
      ),
    ).toEqual([
      ["payout.look", { state: "sending" }],
      ["payout.look", { state: "paid" }],
    ]);
  });

  it.each([
    ["arrived", "paid", "arrived"],
    ["not_sent", "failed", "not-sent"],
    ["came_back", "returned", "came-back"],
  ] as const)("goes where Coinflow wrote with two people: %s", async (wrote, ends, state) => {
    const { id } = await lostPay(db, "wren"),
      ask = await asked(id, wrote);
    expect(await about("sam", id, await says(wrote))).toMatchObject({
      status: 409,
      says: "Someone already asked for this. It waits for a second yes.",
    });
    expect((await page("ava")).lost).toMatchObject([
      {
        state: "asked",
        can: [],
        ask: {
          seat: "second",
          by: "noor",
          why: WROTE,
          code: true,
          about: { name: "wren" },
          said: wrote,
          number: wrote === "not_sent" ? null : "co-77",
          cents: 50_000,
        },
      },
    ]);
    expect((await answer("noor", ask, { do: "yes", code: await numbersNow(1) })).status).toBe(404);
    expect(await answer("ava", ask, { do: "yes", code: await wrongNumbers() })).toMatchObject({
      status: 409,
      code: "wrong",
    });
    expect(await stateOf(id)).toBe("sending");
    expect((await answer("ava", ask, { do: "yes", code: await numbersNow() })).status).toBe(200);
    expect(await stateOf(id)).toBe(ends);
    // It stays on the page for a while, so that everyone sees what became of it.
    expect((await page()).lost).toMatchObject([
      { id, state, can: wrote === "arrived" ? ["came_back"] : [], ask: null },
    ]);
    expect(
      (await db.staffRecord.findMany({ where: { subjectKind: "payout", subjectId: id }, orderBy: { at: "asc" } })).map(
        ({ action, actorId, why, doneAlone }) => [action, actorId, why, doneAlone],
      ),
    ).toEqual([
      ["ask.make", idOf("noor"), WROTE, false],
      ["payout.said", idOf("ava"), null, false],
    ]);
  });

  it("isn't entered once Coinflow says something else, and the ask is taken back", async () => {
    const { id } = await lostPay(db, "wren"),
      ask = await asked(id, "not_sent");
    found.mockImplementation(async () => ({ down: true }));
    expect(await answer("ava", ask, { do: "yes", code: await numbersNow() })).toMatchObject({
      status: 409,
      says: "Coinflow didn't answer. Try again. Nothing was written down.",
    });
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).answer).toBeNull();
    finds("sent");
    expect(await answer("ava", ask, { do: "yes", code: await numbersNow() })).toMatchObject({
      status: 409,
      says: CHANGED,
    });
    expect([
      (await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).answer,
      await stateOf(id),
      await db.payoutCall.count({ where: { payoutId: id, what: "written" } }),
    ]).toEqual(["taken_back", "sent", 0]);
    expect(await db.staffRecord.findFirstOrThrow({ where: { action: "ask.take_back" } })).toMatchObject({
      actorId: idOf("ava"),
      subjectId: id,
      why: CHANGED,
    });
  });

  it("tells both people that the search still says it was sent, and that we have a number, before they write down that it never was", async () => {
    const { id } = await lostPay(db, "wren", 50_000, 16),
      what = { search: "sent", held: true },
      BAD = "That isn't a number Coinflow gave for this payout. Check it.";
    await searched(id, 15, "sent");
    expect((await page()).lost).toMatchObject([
      { id, state: "asking-coinflow", can: ["arrived", "not_sent", "came_back"], ...what },
    ]);
    // The number itself is on no page. Whoever enters the answer reads it in the letter, so a letter about another payout doesn't count.
    expect(JSON.stringify(await page())).not.toContain("co:" + id);
    for (const reference of [null, "co-other"])
      expect(await about("noor", id, await says("not_sent", { search: "sent", reference }))).toMatchObject({
        status: 409,
        says: BAD,
        pay: { state: "asking-coinflow" },
      });
    const ask = await asked(id, "not_sent", { search: "sent", reference: "co:" + id });
    expect((await page("ava")).lost).toMatchObject([
      { state: "asked", ask: { seat: "second", said: "not_sent", ...what }, ...what },
    ]);
    expect((await answer("ava", ask, { do: "yes", code: await numbersNow() })).status).toBe(200);
    expect(await stateOf(id)).toBe("failed");
  });

  it("writes nothing down when the search says something else than the page did, also for someone alone", async () => {
    const { id } = await lostPay(db, "wren", 50_000, 18),
      body = { reference: "co:" + id, alone: true };
    await searched(id, 16, "sent");
    found.mockImplementation(async () => ({ none: true }));
    await asRequest(db, () => askAbout(rootOf(), id, new TestClock(new Date(Date.now() - 36e5).toISOString())));
    await only("noor");
    expect((await page()).lost).toMatchObject([{ id, search: "none", held: true, alone: true }]);
    // It is `sent` before the press and after it, and only the search says something new.
    finds("sent");
    expect(await about("noor", id, await says("not_sent", body))).toMatchObject({
      status: 409,
      says: CHANGED,
      pay: { state: "asking-coinflow", search: "sent", ask: null },
    });
    expect([
      await stateOf(id),
      await db.payoutCall.count({ where: { payoutId: id, what: "written" } }),
      await db.staffAsk.count({ where: { kind: "money_said", subjectId: id } }),
    ]).toEqual(["sent", 0, 0]);
    // Now they have read it, and it is their call.
    expect(await about("noor", id, await says("not_sent", { ...body, search: "sent" }))).toMatchObject({
      status: 200,
      done: true,
      pay: { state: "not-sent" },
    });
  });

  it("tells them that one we have as paid is stuck", async () => {
    const { id } = await lostPay(db, "wren", 50_000, 36),
      what = { search: "stuck", held: true };
    await searched(id, 35, "paid");
    await searched(id, 20, "stuck");
    expect((await page()).lost).toMatchObject([
      { id, state: "asking-coinflow", can: ["arrived", "came_back"], ...what },
    ]);
    const ask = await asked(id, "arrived", { search: "stuck", reference: "co:" + id });
    expect((await page("ava")).lost).toMatchObject([{ state: "asked", ask: { said: "arrived", ...what } }]);
    expect((await answer("ava", ask, { do: "yes", code: await numbersNow() })).status).toBe(200);
    expect([await stateOf(id), (await page()).lost]).toMatchObject(["paid", [{ id, state: "arrived" }]]);
  });

  it.each(leaves)(
    "doesn't count what somebody wrote down who then %s, and Coinflow isn't even asked",
    async (_, tick, goes) => {
      if (tick) here.noor = await atWork(db, idOf("noor"), "help", ["money"]);
      const { id } = await lostPay(db, "wren"),
        ask = await asked(id, "not_sent"),
        code = await numbersNow();
      await goes(db, idOf("noor"));
      found.mockClear();
      expect(await answer("ava", ask, { do: "yes", code })).toMatchObject({ status: 409, says: LEFT });
      expect([
        found.mock.calls.length,
        await stateOf(id),
        await db.payoutCall.count({ where: { payoutId: id, what: "written" } }),
        (await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).answer,
      ]).toEqual([0, "sending", 0, "taken_back"]);
      expect((await page("sam")).lost).toMatchObject([{ id, state: "asking-coinflow", ask: null }]);
      // Somebody else who read the letter writes it down.
      const { pay } = await about("sam", id, await says("arrived"));
      expect((await answer("ava", pay!.ask!.id, { do: "yes", code })).status).toBe(200);
      expect(await stateOf(id)).toBe("paid");
    },
  );

  it("counts it when whoever wrote it down has another job that can do that too", async () => {
    const { id } = await lostPay(db, "wren"),
      ask = await asked(id);
    await atWork(db, idOf("noor"), "lead");
    expect((await answer("ava", ask, { do: "yes", code: await numbersNow() })).status).toBe(200);
    expect(await stateOf(id)).toBe("paid");
  });

  it("takes an ask back once Coinflow answers about another payout, and then takes what it writes about that", async () => {
    const { id, runId } = await lostPay(db, "wren"),
      at = new Date();
    await db.payout.create({
      data: {
        runId,
        userId: idOf("kai"),
        wayId: "gone",
        cents: 1_000,
        sentCents: 1_000,
        state: "sent",
        providerId: "co-other",
        sendingAt: at,
        sentAt: at,
        createdAt: at,
      },
    });
    const ask = await asked(id, "not_sent");
    found.mockImplementation(async () => ({ id: "co-other", status: "paid" }));
    await quietly(async () => {
      expect(await answer("ava", ask, { do: "yes", code: await numbersNow() })).toMatchObject({
        status: 409,
        says: CHANGED,
      });
      expect([
        (await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).answer,
        await stateOf(id),
        await db.payoutCall.count({ where: { payoutId: id, what: "written" } }),
      ]).toEqual(["taken_back", "sending", 0]);
      expect(await about("noor", id)).toMatchObject({
        status: 200,
        same: true,
        pay: {
          state: "asking-coinflow",
          search: "another",
          held: false,
          can: ["arrived", "not_sent", "came_back"],
          ask: null,
        },
      });
      // Whose number it is, is on no page. A press from a page that didn't say so yet is refused, and so is that number.
      expect(JSON.stringify(await page())).not.toContain("co-other");
      const code = await numbersNow(1);
      expect(await about("noor", id, await says("not_sent", { code }))).toMatchObject({
        status: 409,
        says: CHANGED,
        pay: { search: "another", ask: null },
      });
      expect(
        await about("noor", id, await says("arrived", { code, search: "another", reference: "co-other" })),
      ).toMatchObject({ status: 409, says: "That isn't a number Coinflow gave for this payout. Check it." });
      const next = await asked(id, "not_sent", { code, search: "another" });
      expect((await page("ava")).lost).toMatchObject([
        { state: "asked", ask: { seat: "second", said: "not_sent", search: "another" } },
      ]);
      expect((await answer("ava", next, { do: "yes", code: await numbersNow() })).status).toBe(200);
    });
    expect(await stateOf(id)).toBe("failed");
  });

  it("isn't asked for when Coinflow explains it at the first press", async () => {
    const { id } = await lostPay(db, "wren");
    finds("paid");
    expect(await about("noor", id, await says("not_sent"))).toMatchObject({
      status: 409,
      says: CHANGED,
      pay: { state: "arrived", ask: null },
    });
    expect([
      await stateOf(id),
      await db.staffAsk.count({ where: { kind: "money_said", answer: null, subjectId: id } }),
    ]).toEqual(["paid", 0]);
  });

  it("takes a number only with an answer that has one, and only a good one", async () => {
    const { id } = await lostPay(db, "wren");
    for (const body of [
      await says("arrived", { reference: null }),
      await says("arrived", { reference: " " }),
      await says("not_sent", { reference: undefined }),
      await says("arrived", { search: undefined }),
      await says("arrived", { search: 5 }),
      await says("arrived", { why: " " }),
      await says("arrived", { coinflowSays: "never-sent" }),
      await says("arrived", { code: "1" }),
    ])
      expect((await about("noor", id, body)).status).toBe(400);
    expect(found).not.toHaveBeenCalled();
    expect(await about("noor", id, await says("arrived", { reference: "two words" }))).toMatchObject({
      status: 409,
      says: "That isn't a number Coinflow gave for this payout. Check it.",
      pay: { state: "asking-coinflow" },
    });
    // Coinflow never gave us one, so a letter that has one is about something else.
    expect(await about("noor", id, await says("not_sent", { reference: "co-77" }))).toMatchObject({
      status: 409,
      says: "That isn't a number Coinflow gave for this payout. Check it.",
    });
    // Those numbers can be used again.
    await asked(id);
  });

  it("never takes the yes of the person it was paid to while somebody else can give it", async () => {
    const { id } = await lostPay(db, idOf("ava")),
      ask = await asked(id);
    expect((await answer("ava", ask, { do: "yes", code: await numbersNow() })).status).toBe(404);
    expect((await answer("sam", ask, { do: "yes", code: await numbersNow() })).status).toBe(200);
  });

  it("is one press for someone alone", async () => {
    const { id } = await lostPay(db, "wren");
    await only("noor");
    expect((await page()).lost).toMatchObject([{ alone: true }]);
    expect(await about("noor", id, await says("came_back", { alone: true }))).toMatchObject({
      status: 200,
      done: true,
      pay: { state: "came-back", ask: null },
    });
    expect(await stateOf(id)).toBe("returned");
    expect((await db.staffRecord.findFirstOrThrow({ where: { action: "payout.said" } })).doneAlone).toBe(true);
  });

  it("can come back at any time once it was paid, from the list it is on", async () => {
    const { id, runId } = await lostPay(db, "wren");
    finds("paid");
    await about("noor", id);
    expect((await page("noor", runId)).people).toMatchObject([{ name: "wren", state: "paid", paid: id }]);
    expect([(await page("noor", runId)).lost, (await page("noor", null, "no such payout")).lost]).toEqual([[], []]);
    for (const list of [null, runId])
      expect((await page("noor", list, id)).lost).toMatchObject([
        { id, state: "arrived", can: ["came_back"], search: "paid", held: true },
      ]);
    expect((await about("noor", id, await says("arrived", { search: "paid" }))).status).toBe(409);
    expect(await about("noor", id, await says("came_back", { search: "paid", reference: "co:" + id }))).toMatchObject({
      status: 200,
      pay: { state: "asked" },
    });
    expect((await page("ava", null, id)).lost).toMatchObject([
      { ask: { seat: "second", said: "came_back", search: "paid", held: true } },
    ]);
  });
});

describe("a second list", () => {
  const root = { auth: { production: false } } as never;
  /** A list that was agreed to and stopped after this became of these. */
  async function stopped(...ends: [who: string, to: Parameters<typeof goes>[1]][]) {
    await owing(db, ["fern", 90_000], ["moss", 40_000], ["reed", 30_000]);
    const { askId, runId, list } = await listed(db, idOf("noor"));
    expect((await answer("ava", askId, await yes(list))).status).toBe(200);
    const ids = [];
    for (const [who, to] of ends) ids.push(await goes(who, to));
    expect((await stop("sam", runId)).status).toBe(200);
    return ids;
  }
  /** The same, after the bank refused them. */
  const refused = (...who: string[]) => stopped(...who.map((one): [string, "failed"] => [one, "failed"]));

  it("asks what became of everyone who was refused first, and starts nothing without an answer", async () => {
    const [id] = await refused("fern");
    expect((await page()).next).toMatchObject({ count: 3, refused: 1 });
    found.mockImplementation(async () => ({ down: true }));
    expect(await start("noor")).toMatchObject({ status: 409, says: "Coinflow didn't answer. Try again." });
    expect(await runs()).toEqual(["stopped"]);
    found.mockImplementation(async () => ({ none: true }));
    expect((await start("noor")).status).toBe(200);
    expect(found.mock.calls).toEqual([[id!], [id!]]);
    expect(await runs()).toEqual(["stopped", "asked"]);
  });

  it("asks about those whose money came back too", async () => {
    const ids = await stopped(["fern", "returned"], ["moss", "failed"]);
    expect((await page()).next).toMatchObject({ count: 3, refused: 2 });
    expect((await start("noor")).status).toBe(200);
    expect(found.mock.calls.flat().sort()).toEqual(ids.toSorted());
  });

  /** Why someone isn't paid, as Who can be paid has it. */
  const whyNot = async (id: string) =>
    (await reads("noor", access => whoRoom(access))).tabs.cant.find(one => one.id === id)?.why;

  it("leaves out only the one about whom Coinflow answers with another payout, and starts for everyone else", async () => {
    const [id] = await stopped(["fern", "failed"], ["moss", "sent"]);
    found.mockImplementation(async () => ({ id: "co-moss", status: "paid" }));
    await quietly(async () => {
      // The list is another one now, so it is shown before anybody asks for it.
      expect(await start("noor")).toMatchObject({
        status: 409,
        says: "The list changed since you saw it. Look at it again.",
        view: { state: "stopped", next: { count: 1, cents: 30_000 }, people: [{ name: "reed" }] },
      });
      expect(await whyNot("fern")).toBe("in-flight");
      expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 1, cents: 30_000 } } });
    });
    expect([found.mock.calls, await runs()]).toEqual([
      [[id!], [id!]],
      ["stopped", "asked"],
    ]);
  });

  it("puts them on the list again once two people wrote down what Coinflow says about that, for as long as it answers the same", async () => {
    const [id] = await stopped(["fern", "failed"], ["moss", "sent"]);
    found.mockImplementation(async () => ({ id: "co-moss", status: "paid" }));
    await quietly(async () => {
      expect((await start("noor")).status).toBe(409);
      expect((await page()).lost).toMatchObject([
        {
          id,
          name: "fern",
          state: "asking-coinflow",
          search: "another",
          held: false,
          can: ["arrived", "not_sent", "came_back"],
        },
      ]);
      const { pay } = await about("noor", id!, {
        coinflowSays: "not_sent",
        reference: null,
        why: "It never went.",
        code: await numbersNow(),
        alone: false,
        search: "another",
      });
      expect((await answer("sam", pay!.ask!.id, { do: "yes", code: await numbersNow() })).status).toBe(200);
      expect((await page()).next).toMatchObject({ count: 2, cents: 120_000 });
      expect(await about("noor", id!)).toMatchObject({
        status: 200,
        same: true,
        pay: { state: "not-sent", can: ["arrived"] },
      });
    });
    expect(await whyNot("fern")).toBeUndefined();
    expect(await start("noor", { code: await numbersNow(1) })).toMatchObject({
      status: 200,
      view: { ask: { n: 2, cents: 120_000 } },
    });
  });

  it("keeps them off the list of a later month too, until Coinflow says something about their own payout", async () => {
    const { books } = await two(),
      older = addMonths(LAST, -1);
    await books.clear();
    await books.final(older, ["fern", 90_000]);
    const { askId, runId, list } = await listed(db, idOf("noor"));
    expect((await answer("ava", askId, await yes(list))).status).toBe(200);
    const id = await goes("fern", "failed");
    expect((await stop("sam", runId)).status).toBe(200);
    await db.payoutCall.create({ data: { payoutId: id, what: "find", answer: "another:co-other", at: new Date() } });
    // No answer at all says nothing either way.
    await db.payoutCall.create({ data: { payoutId: id, what: "find", answer: "down", at: new Date(Date.now() + 1) } });
    await books.final(LAST, ["moss", 40_000]);
    expect([(await page()).next, await whyNot("fern")]).toMatchObject([{ count: 1, cents: 40_000 }, "in-flight"]);
    found.mockImplementation(async () => ({ down: true }));
    expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 1, cents: 40_000 } } });
    expect(found.mock.calls).toEqual([[id]]);
    // Somebody takes that one back, and by then Coinflow says that it never had it.
    expect((await answer("noor", (await page()).ask!.id, { do: "take-back" })).status).toBe(200);
    found.mockImplementation(async () => ({ none: true }));
    // The numbers of the first start are used up.
    const code = await numbersNow(1);
    expect(await start("noor", { code })).toMatchObject({ status: 409, view: { next: { count: 2, cents: 130_000 } } });
    expect([await whyNot("fern"), (await start("noor", { code })).status]).toEqual([undefined, 200]);
  });

  /** A payout of theirs that failed 70 days ago, on an older payday. With a letter it was 100 days ago, and two people entered then that it never went, while the search answered about another payout. */
  async function lost(userId: string, letter = true) {
    const day = new Date(Date.now() - (letter ? 100 : 70) * 86_400_000),
      later = (minutes: number) => new Date(day.getTime() + minutes * 60_000);
    const run = await db.payRun.create({
      data: {
        kind: "makers",
        period: addMonths(LAST, -3),
        state: "stopped",
        askId: "lost" + userId,
        count: 1,
        totalCents: 90_000,
        listHash: "h",
        startsOn: day,
        createdById: idOf("noor"),
        createdAt: day,
      },
    });
    const { id } = await db.payout.create({
      data: {
        runId: run.id,
        userId,
        wayId: "gone",
        cents: 90_000,
        sentCents: 90_000,
        state: "failed",
        reason: "bank",
        sendingAt: day,
        endedAt: day,
        createdAt: day,
      },
    });
    if (letter)
      await db.payoutCall.createMany({
        data: [
          { payoutId: id, what: "find", answer: "another:co-other", at: later(1) },
          { payoutId: id, what: "written", answer: "never-sent another:co-other", at: later(2) },
        ],
      });
    return id;
  }

  it.each([
    ["with a written answer, however old", true],
    ["that was lost on an older payday", false],
  ] as const)(
    "asks once more about one %s, and doesn't pay it a second time when it went after all",
    async (_, letter) => {
      await two();
      const id = await lost("fern", letter);
      // Their bank was refused on no list of this month.
      expect((await page()).next).toMatchObject({ count: 2, cents: 130_000, refused: 0 });
      found.mockImplementation(async key => ({ id: "co:" + key, status: "paid", feeCents: 25 }));
      expect(await start("noor")).toMatchObject({
        status: 409,
        says: "The list changed since you saw it. Look at it again.",
        view: { next: { count: 1, cents: 40_000 } },
      });
      expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 1, cents: 40_000 } } });
      expect([found.mock.calls, (await db.payout.findUniqueOrThrow({ where: { id } })).state]).toEqual([
        [[id]],
        "paid",
      ]);
    },
  );

  it.each([
    ["with a written answer", true],
    ["that was lost on an older payday", false],
  ] as const)(
    "leaves out only the person of one %s when nobody answers, and has them on the list again once somebody does",
    async (_, letter) => {
      await two();
      const id = await lost("fern", letter);
      found.mockImplementation(async () => ({ down: true }));
      expect(await start("noor")).toMatchObject({ status: 409, view: { next: { count: 1, cents: 40_000 }, lost: [] } });
      expect(await whyNot("fern")).toBe("in-flight");
      expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 1, cents: 40_000 } } });
      expect(found.mock.calls).toEqual([[id], [id]]);
      expect((await answer("noor", (await page()).ask!.id, { do: "take-back" })).status).toBe(200);
      found.mockImplementation(async () => ({ none: true }));
      const code = await numbersNow(1);
      expect(await start("noor", { code })).toMatchObject({
        status: 409,
        view: { next: { count: 2, cents: 130_000 } },
      });
      expect([await whyNot("fern"), (await start("noor", { code })).status]).toEqual([undefined, 200]);
    },
  );

  it("starts nothing while there wasn't time to ask about each of those", async () => {
    await two();
    const ids = [await lost("fern"), await lost("moss")].toSorted(),
      clock = new TestClock(new Date().toISOString()),
      asked: string[] = [];
    const slow = {
        ...payoutsOf(root),
        find: async (key: string) => {
          asked.push(key);
          clock.advance(50_000);
          return { none: true } as const;
        },
      },
      ask = () => asRequest(db, () => askAboutRefused(root, clock, slow));
    await expect(ask()).rejects.toMatchObject({ problem: "old" });
    await ask();
    expect(asked).toEqual(ids);
  });

  it("doesn't pay one that got there after all a second time", async () => {
    const [id] = await refused("fern");
    found.mockImplementation(async key => ({ id: "co:" + key, status: "paid", feeCents: 25 }));
    // The list is another one now, so it is shown before anybody asks for it.
    expect(await start("noor")).toMatchObject({
      status: 409,
      says: "The list changed since you saw it. Look at it again.",
      view: { next: { count: 2, cents: 70_000 } },
    });
    expect(await runs()).toEqual(["stopped"]);
    expect(await start("noor")).toMatchObject({ status: 200, view: { ask: { n: 2, cents: 70_000 } } });
    expect((await db.payout.findUniqueOrThrow({ where: { id: id! } })).state).not.toBe("failed");
  });

  it("goes on where it stopped when Coinflow is slow", async () => {
    const ids = (await refused("fern", "moss")).toSorted(),
      clock = new TestClock(new Date().toISOString()),
      asked: string[] = [];
    const slow = {
      ...payoutsOf(root),
      find: async (key: string) => {
        asked.push(key);
        clock.advance(50_000);
        return { none: true } as const;
      },
    };
    const ask = () => asRequest(db, () => askAboutRefused(root, clock, slow));
    await expect(ask()).rejects.toMatchObject({ problem: "old" });
    await ask();
    expect(asked).toEqual(ids);
    // Both were asked about just now.
    await ask();
    expect(asked).toEqual(ids);
    await expect(asRequest(db, () => askAboutRefused({ auth: { production: true } } as never))).rejects.toMatchObject({
      problem: "off",
    });
  });
});
