import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { FIRST_FEE_CENTS } from "../../../src/features/money/cash-out.ts";
import { askAbout, askForCashOut, payHour } from "../../../src/features/money/payday.ts";
import type { Found, Payouts } from "../../../src/features/money/ports.ts";
import { rukenPlace } from "../../../src/features/money/ways.ts";
import {
  cashOuts,
  changePlace,
  keepBack,
  oddPayouts,
  readyNow,
  rukenPlaces,
  type CashOutRefused,
  type HeldReady,
} from "../../../src/features/money/store/cash-out.ts";
import { inLedger, postEntry, type LedgerLine } from "../../../src/features/money/store/ledger.ts";
import { coinflowSaid, standsAt, unexplained } from "../../../src/features/money/store/looks.ts";
import {
  approveCashOut,
  approvePayday,
  buildCashOut,
  buildPayday,
  stopPayday,
} from "../../../src/features/money/store/payday.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Ruken's cash-out on 20 April 2027, when March is final and April is open: what is ready, the two yeses, and the one sender.

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

type Send = Parameters<Payouts["send"]>[0];
type Said = Awaited<ReturnType<Payouts["send"]>>;
type Held = Awaited<ReturnType<Payouts["held"]>>;
let sends: Send[], onSend: (one: Send) => Said, onFind: (key: string) => Found, onHeld: () => Held;
const MARCH = toMonth("2027-03"),
  APRIL = toMonth("2027-04"),
  NOW = new Date("2027-04-20T16:00:00Z"),
  HOUR = 3_600_000;
const later = (hours: number) => new Date(NOW.getTime() + hours * HOUR),
  at = (now: Date) => new TestClock(now.toISOString());
const root = { auth: { production: false } } as never;
let made = 0;

const ledger = <T>(work: Parameters<typeof inLedger<T>>[0]) => asRequest(db, () => inLedger(work));
const post = (period: typeof MARCH, ...lines: LedgerLine[]) =>
  ledger(async tx => {
    await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
    await postEntry(tx, { key: `fix:${++made}`, period, kind: "correction", lines });
  });
/** April pays for something, which is money Ruken has lost until April is final. */
const loses = (cents: bigint) => post(APRIL, ["platform:costs", cents], ["coinflow:held", -cents]);

/** March is final. Ruken earned $52.00 in it, a maker is owed $300.00, $20.00 waits for later days and $3.00 is tax. The provider holds all of that. Two dollars stay for the fees of the maker's pay and of a cash-out, so $50.00 is ready. */
beforeEach(async () => {
  [sends, onSend, onFind, onHeld] = [
    [],
    ({ key }) => ({ sent: "co:" + key }),
    key => ({ id: "co:" + key, status: "paid", feeCents: 25 }),
    () => ({ readyCents: 1_000_000, comingCents: 0, owedCents: 0 }),
  ];
  await books.clear();
  await empty(db, "PayRun", "PayoutWay", "PayoutPerson", "StaffAsk", "StaffSwitch", "RukenWay", "RukenReserve");
  await books.person("maker");
  await post(
    MARCH,
    ["coinflow:held", 37_500n],
    ["platform:revenue:premium", -5200n],
    [`studios:${MARCH}`, -30_000n],
    ["membership:later", -2000n],
    ["tax:owed", -300n],
  );
  await books.final(MARCH, ["maker", 30_000]);
  await db.rukenWay.create({
    data: {
      id: "bank",
      kind: "bank",
      token: "fake-bank:ruken",
      last4: "7781",
      byId: "owner",
      at: new Date("2027-01-01"),
    },
  });
});

/** The maker can be paid all they are owed, and two people agreed to that. */
async function payday(now = NOW) {
  await db.user.update({ where: { id: "maker" }, data: { adultOn: new Date("2015-01-01") } });
  await db.payoutPerson.create({ data: { userId: "maker", check: "passed", tax: "done" } });
  await db.payoutWay.create({
    data: { userId: "maker", kind: "bank", token: "fake-bank:maker", last4: "4417", addedAt: new Date("2027-03-20") },
  });
  await ledger(async tx =>
    approvePayday(
      tx,
      "payday",
      await buildPayday(tx, "payday", "owner", heard(now), at(now)),
      { userId: "money", alone: false },
      at(now),
    ),
  );
}
/** A payout of the maker's from long ago, that the provider has by this number or never took. */
async function old(number: string | null, state: "sent" | "failed" = number ? "sent" : "failed", cents = 1) {
  const askId = "old" + ++made,
    day = new Date("2026-02-01");
  const run = await db.payRun.create({
    data: {
      kind: "makers",
      period: 1900 + made + "-01",
      state: "done",
      askId,
      count: 1,
      totalCents: cents,
      listHash: "h",
      startsOn: day,
      createdById: "owner",
      createdAt: day,
    },
  });
  const { id } = await db.payout.create({
    data: {
      runId: run.id,
      userId: "maker",
      wayId: "gone",
      cents,
      sentCents: cents,
      providerId: number,
      sendingAt: day,
      createdAt: day,
      ...(state === "sent" ? { state, sentAt: later(5) } : { state, reason: "bank", endedAt: day }),
    },
  });
  return id;
}
/** What two people entered about it in February 2027: it never went, while the search answered about another payout. */
const wrote = (payoutId: string, number: string) =>
  db.payoutCall.createMany({
    data: [
      { payoutId, what: "find", answer: "another:" + number, at: new Date("2027-02-02T00:00:00Z") },
      { payoutId, what: "written", answer: "never-sent another:" + number, at: new Date("2027-02-02T01:00:00Z") },
    ],
  });
/** A cash-out of $10.00 that failed 78 days ago, on 1 February 2027, and has such an answer. The other payout has this number. */
async function written(number = "co:else") {
  const askId = "old" + ++made,
    day = new Date("2027-02-01");
  await old(number, "failed");
  const run = await db.payRun.create({
    data: {
      kind: "ruken",
      period: "2027-02",
      state: "done",
      askId,
      count: 1,
      totalCents: 1000,
      listHash: "h",
      startsOn: day,
      createdById: "owner",
      createdAt: day,
    },
  });
  const { id } = await db.payout.create({
    data: {
      runId: run.id,
      wayId: "bank",
      cents: 1000,
      sentCents: 1000,
      sendingAt: day,
      createdAt: day,
      state: "failed",
      reason: "not-sent",
      endedAt: day,
    },
  });
  await wrote(id, number);
  return id;
}

const ready = async () => Number((await asRequest(db, () => readyNow())).ready.readyCents);
const heard = (now = NOW, readyCents = 1_000_000): HeldReady => ({ readyCents, heardAt: now });
const ask = (
  cents: number,
  { wayId = "bank", now = NOW, held = heard(now) }: { wayId?: string; now?: Date; held?: HeldReady } = {},
  askId = "ask" + ++made,
) =>
  ledger(async tx => {
    await buildCashOut(tx, askId, "owner", { cents, wayId }, held, at(now));
    await tx.staffAsk.create({
      data: { id: askId, kind: "money_cash_out", why: "April's costs.", askedById: "owner", askedAt: now },
    });
    return askId;
  });
const yes = (askId: string, by = { userId: "money", alone: false }, now = NOW) =>
  ledger(async tx => {
    await approveCashOut(tx, askId, by, at(now));
    await tx.staffAsk.update({
      where: { id: askId },
      data: { answer: "yes", answeredById: by.userId, answeredAt: now, doneAlone: by.alone },
    });
  });
const agreed = async (cents: number, how?: Parameters<typeof ask>[1]) => {
  const askId = await ask(cents, how);
  await yes(askId, undefined, how?.now);
  return askId;
};
const port = (): Payouts => ({
  ...payoutsOf(root),
  send: async one => {
    sends.push(one);
    return onSend(one);
  },
  find: async key => onFind(key),
  held: async () => onHeld(),
});
const hour = (now = NOW) => asRequest(db, () => payHour(root, at(now), port(), 20));
const why = (work: Promise<unknown>) =>
  work.then(
    () => "kept",
    (error: CashOutRefused) => (error.name === "CashOutRefused" ? error.problem : Promise.reject(error)),
  );
const theOne = () =>
  db.payout.findFirstOrThrow({ where: { userId: null }, orderBy: { createdAt: "desc" }, include: { run: true } });
const stands = async () => {
  const { state, reason, run } = await theOne();
  return [state, reason, run.state];
};
const drawn = async () => (await books.accounts())["platform:drawn"] ?? 0;
/** What went wrong is logged by the payout's id, and nothing of where it goes. */
async function quietly<T>(work: () => Promise<T>): Promise<T> {
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    const done = await work();
    for (const words of log.mock.calls) expect(words.join(" ")).not.toContain("fake-bank");
    return done;
  } finally {
    log.mockRestore();
  }
}

describe("what is ready", () => {
  it("is Ruken's part of final months, and nobody else's money or money that waits", async () => {
    const { books: parts, ready: sum } = await asRequest(db, () => readyNow());
    expect(parts).toEqual({
      earned: 5200n,
      spent: 0n,
      lost: 0n,
      drawn: 0n,
      owing: 0n,
      held: 37_500n,
      makers: 30_000n,
      later: 2000n,
      rest: 300n,
      fees: 2n * BigInt(FIRST_FEE_CENTS),
    });
    expect(sum).toEqual({ readyCents: 5000n, lessCents: 0n, shortCents: 0n });
    // What Ruken earned in April isn't its own yet, and neither is what April's makers earned.
    await post(APRIL, ["coinflow:held", 9000n], ["platform:revenue:extras", -4000n], [`studios:${APRIL}`, -5000n]);
    expect(await ready()).toBe(5000);
    await post(APRIL, ["coinflow:held", -9000n], ["platform:revenue:extras", 4000n], [`studios:${APRIL}`, 5000n]);
    await loses(700n);
    expect(await ready()).toBe(4300);
  });

  it("counts what a maker owes for nobody else, and what a studio lost in an open month for no other studio", async () => {
    // One maker owes Ruken $10.00. The other is still owed all of theirs.
    await books.person("owes");
    await post(APRIL, ["maker:owes:payable", 1000n], ["coinflow:held", -1000n]);
    expect(await asRequest(db, () => readyNow())).toMatchObject({
      books: { makers: 30_000n, owing: 1000n },
      ready: { readyCents: 4000n, lessCents: 0n },
    });
    // April has $6.00 for its studios: one made $10.00, and the other lost $4.00.
    await post(APRIL, ["coinflow:held", 600n], [`studios:${APRIL}`, -600n]);
    await db.studioLine.createMany({
      data: [
        { makerUserId: "maker", kind: "dispute_back" as const, cents: 1000 },
        { makerUserId: "owes", kind: "dispute" as const, cents: -400 },
      ].map(line => ({ ...line, period: APRIL, refId: "line-" + line.kind, at: NOW })),
    });
    expect(await asRequest(db, () => readyNow())).toMatchObject({
      books: { makers: 31_000n, owing: 1400n },
      ready: { readyCents: 3600n },
    });
  });

  it("counts a studio's loss once when that makes the whole month fall below zero", async () => {
    // One made $10.00 and the other lost $14.00, so April's account has $4.00 too little. The first is still owed $10.00.
    await books.person("owes");
    await post(APRIL, [`studios:${APRIL}`, 400n], ["coinflow:held", -400n]);
    await db.studioLine.createMany({
      data: [
        { makerUserId: "maker", kind: "dispute_back" as const, cents: 1000 },
        { makerUserId: "owes", kind: "dispute" as const, cents: -1400 },
      ].map(line => ({ ...line, period: APRIL, refId: "line-" + line.kind, at: NOW })),
    });
    expect(await asRequest(db, () => readyNow())).toMatchObject({
      books: { makers: 31_000n, owing: 1400n },
      ready: { readyCents: 3600n },
    });
  });

  it("leaves out what a dispute took, held money, the pool, what is on its way and a closed account's debt, each by itself", async () => {
    // A dispute took this, so less is held than Ruken's part, and from here on each cent that is left out by mistake shows.
    await post(APRIL, ["bank:disputed", 600n], ["coinflow:held", -600n]);
    expect(await ready()).toBe(4400);
    await post(APRIL, ["maker:maker:payable", 4000n], ["held:one", -4000n]);
    expect(await ready()).toBe(4400);
    await post(APRIL, ["coinflow:held", 700n], [`pool:premium:${APRIL}`, -700n]);
    expect(await ready()).toBe(4400);
    await post(APRIL, ["maker:maker:payable", 5000n], ["payouts:sending", -5000n]);
    expect(await ready()).toBe(4400);
    // Someone left a shared studio, bore their part of its last loss, and closed their account. Nobody will ever pay that back.
    await books.person("gone");
    await db.user.update({ where: { id: "gone" }, data: { status: "deleted" } });
    await post(APRIL, ["maker:gone:payable", 1000n], ["coinflow:held", -1000n]);
    expect(await asRequest(db, () => readyNow())).toMatchObject({
      books: { owing: 1000n, held: 36_600n, makers: 25_700n, later: 2000n, rest: 5300n, fees: 200n },
      ready: { readyCents: 3400n },
    });
    // What Ruken earns in April makes up for the dispute, but the debt stays off: April can still lose all of that again.
    await post(APRIL, ["coinflow:held", 9000n], ["platform:revenue:extras", -9000n]);
    expect(await ready()).toBe(4000);
  });

  it("keeps back what the owner said last, and says how much is short of it", async () => {
    for (const costsCents of [100n, 2000n])
      await ledger(tx => keepBack(tx, { costsCents, backCents: 500n }, "owner", NOW));
    expect(await ready()).toBe(2500);
    await ledger(tx => keepBack(tx, { costsCents: 6000n, backCents: 0n }, "owner", NOW));
    expect((await asRequest(db, () => readyNow())).ready).toEqual({ readyCents: 0n, lessCents: 0n, shortCents: 1000n });
  });
});

describe("the ask and the yes", () => {
  it("takes all there is and not a cent more, by the books and by what the provider holds", async () => {
    expect(await why(ask(5001))).toBe("less");
    for (const cents of [0, -5, 1.5, NaN]) expect(await why(ask(cents)), String(cents)).toBe("less");
    expect(await why(ask(5000, { held: heard(NOW, 37_499) }))).toBe("less");
    expect(await db.payRun.count()).toBe(0);
    expect(await why(ask(5000, { held: heard(NOW, 37_500) }))).toBe("kept");
    expect(await theOne()).toMatchObject({
      userId: null,
      wayId: "bank",
      cents: 5000,
      state: "ready",
      run: { kind: "ruken", period: APRIL, state: "asked", count: 1, totalCents: 5000n },
    });
  });

  it("needs a place, and an answer of the provider's that is new", async () => {
    expect(await why(ask(100, { wayId: "nowhere" }))).toBe("way");
    expect(await why(ask(100, { held: heard(new Date(NOW.getTime() - 120_001)) }))).toBe("old");
    await ledger(tx => changePlace(tx, { bank: "fake-bank:other", last4: "0002" }, "owner", NOW));
    expect(await why(ask(100))).toBe("way");
    const [bank] = await asRequest(db, () => rukenPlaces());
    expect(bank).toEqual({ id: expect.any(String), kind: "bank", last4: "0002", network: null });
    expect(await why(ask(100, { wayId: bank!.id }))).toBe("kept");
  });

  it("is one at a time, also when two press at once", async () => {
    expect((await Promise.all([why(ask(3000)), why(ask(3000))])).sort()).toEqual(["kept", "open"]);
    const { askId } = (await theOne()).run;
    await yes(askId);
    expect(await why(ask(100))).toBe("open");
    await hour();
    // It is out of what's ready, with a fee that isn't known yet, and the next one can be asked for.
    expect([await ready(), await why(ask(1901)), await why(ask(1900))]).toEqual([1900, "less", "kept"]);
  });

  it("isn't agreed to by whoever asked, but when nobody else can", async () => {
    const askId = await ask(3000);
    expect(await why(yes(askId, { userId: "owner", alone: false }))).toBe("own");
    expect(await why(yes(askId, { userId: "owner", alone: true }))).toBe("kept");
    expect([await why(yes(askId)), (await theOne()).run.state]).toEqual(["over", "approved"]);
  });

  it("is worked out again at the yes, when April lost money since the ask", async () => {
    const askId = await ask(5000);
    await loses(1n);
    expect([await why(yes(askId)), (await theOne()).run.state]).toEqual(["less", "asked"]);
    await ledger(tx => stopPayday(tx, { askId }, "There is less now.", "owner", at(NOW)));
    expect(await stands()).toEqual(["left_out", "stopped", "stopped"]);
    expect(await why(ask(4999))).toBe("kept");
  });

  it("can be stopped by one person until it is sent, and no later", async () => {
    const stop = async () => {
      const { runId } = await theOne();
      return ledger(tx => stopPayday(tx, { id: runId }, "Not today.", "money", at(NOW)));
    };
    await agreed(3000);
    await stop();
    await hour();
    expect([sends, await stands(), await ready()]).toEqual([[], ["left_out", "stopped", "stopped"], 5000]);
    onSend = () => ({ unsure: true });
    await agreed(3000, { now: later(0.1) });
    await quietly(() => hour(later(0.1)));
    await expect(stop()).rejects.toMatchObject({ problem: "over" });
    expect([await stands(), await drawn()]).toEqual([["sending", null, "approved"], 3000]);
  });
});

describe("the send", () => {
  it("goes through the sender everybody's pay goes through, and is looked up like any other", async () => {
    await agreed(5000);
    expect(await hour()).toMatchObject({ did: { sends: { sent: 1 } }, failed: [] });
    const { id } = await theOne();
    expect(sends).toEqual([{ key: id, person: "ruken", to: { bank: "fake-bank:ruken" }, cents: 5000 }]);
    expect([
      await stands(),
      await books.accounts(`payout:${id}:start`),
      await books.accounts(`payout:${id}:sent`),
    ]).toEqual([
      ["sent", null, "done"],
      { "platform:drawn": 5000, "payouts:sending": -5000 },
      { "payouts:sending": 5000, "coinflow:held": -5000 },
    ]);
    expect([await ready(), await hour(later(1))]).toMatchObject([0, { did: { looks: { moved: 1 } }, failed: [] }]);
    // The provider's fee is a cost of April's, so it comes out of what is ready next. From now on that is what each payout is taken to cost.
    expect([await stands(), await books.accounts(`payout:${id}:cost`)]).toEqual([
      ["paid", null, "done"],
      { "platform:costs": 25, "coinflow:held": -25 },
    ]);
    expect(await asRequest(db, () => cashOuts())).toMatchObject([
      { payoutId: id, cents: 5000, state: "done", payout: "paid", way: { kind: "bank", last4: "7781" }, feeCents: 25 },
    ]);
    expect(await asRequest(db, () => readyNow())).toMatchObject({
      books: { lost: 25n, fees: 50n },
      ready: { readyCents: 125n },
    });
    // What makers are owed was never touched.
    expect(await books.accounts()).toMatchObject({
      "maker:maker:payable": -30_000,
      "membership:later": -2000,
      "tax:owed": -300,
    });
  });

  it("leaves the provider enough for its fees, so all of it covers everyone else after them", async () => {
    await agreed(5000);
    await payday();
    onFind = key => ({
      id: "co:" + key,
      status: "paid",
      feeCents: sends.find(one => one.key === key)?.person === "ruken" ? FIRST_FEE_CENTS : 40,
    });
    await hour();
    await hour(later(1));
    expect(sends.map(({ person, cents }) => [person, cents])).toEqual([
      ["maker", 30_000],
      ["ruken", 5000],
    ]);
    // The provider took both fees, and still holds what waits, the tax and what the maker's pay cost less than it could have.
    expect(await books.accounts()).toMatchObject({
      "coinflow:held": 2360,
      "membership:later": -2000,
      "tax:owed": -300,
    });
    // The largest fee so far counts, and only for the next cash-out: everyone is paid.
    expect((await asRequest(db, () => readyNow())).books.fees).toBe(BigInt(FIRST_FEE_CENTS));
  });

  it("waits for a yes and while payday is paused, and comes after everyone's pay", async () => {
    const askId = await ask(5000);
    await hour();
    expect(sends).toEqual([]);
    await yes(askId);
    await db.staffSwitch.create({ data: { name: "payouts", off: true, why: "", byId: "owner", at: NOW } });
    await hour();
    expect(sends).toEqual([]);

    await db.staffSwitch.update({ where: { name: "payouts" }, data: { off: false } });
    await payday();
    await hour();
    expect(sends.map(({ person }) => person)).toEqual(["maker", "ruken"]);
  });

  it("is worked out again right before it, and none of it goes when there is less", async () => {
    await agreed(5000);
    await loses(1n);
    expect(await hour()).toMatchObject({ did: { sends: { sent: 0, leftOut: 1 } }, failed: [] });
    expect([sends, await stands(), await drawn(), await ready()]).toEqual([
      [],
      ["left_out", "less", "stopped"],
      0,
      4999,
    ]);
  });

  it("asks the provider what it holds, and leaves out what it still bills Ruken for", async () => {
    await agreed(5000);
    onHeld = () => ({ down: true });
    expect(await quietly(hour)).toMatchObject({ did: { sends: { sent: 0, left: 1 } }, failed: ["cash-out-silent"] });
    expect((await theOne()).state).toBe("ready");
    onHeld = () => ({ readyCents: 37_600, comingCents: 50_000, owedCents: 101 });
    await hour();
    expect([sends, await stands()]).toEqual([[], ["left_out", "less", "stopped"]]);
  });

  it("holds up nobody's second try while the provider doesn't say what it holds", async () => {
    await agreed(5000);
    await payday();
    [onSend, onFind, onHeld] = [() => ({ unsure: true }), () => ({ none: true }), () => ({ down: true })];
    expect(await quietly(hour)).toMatchObject({ did: { sends: { unsure: 1, left: 1 } }, failed: ["cash-out-silent"] });
    expect(await quietly(() => hour(later(1)))).toMatchObject({
      did: { looks: { none: 1, tried: 1 } },
      failed: ["cash-out-silent"],
    });
    expect(sends.map(({ person }) => person)).toEqual(["maker", "maker"]);
  });

  it.each<[string, Said, string[], number]>([
    ["holds up nobody's second try when it is refused", { refused: "bank" }, [], 1],
    // The provider may have mixed up keys, and too little for this one is too little for the next.
    ["stops second tries for the hour when its answer has another payout's number", { sent: "co:else" }, ["odd"], 0],
    ["stops them when its key was there before", { seen: true }, ["odd"], 0],
    ["stops them when the provider holds too little", { short: true }, ["short"], 0],
  ])("%s", async (_, said, failed, tried) => {
    await old("co:else");
    await payday();
    [onSend, onFind] = [({ person }) => (person === "ruken" ? said : { unsure: true }), () => ({ none: true })];
    await quietly(hour);
    await agreed(1000, { now: later(1) });
    expect(await quietly(() => hour(later(1)))).toMatchObject({ did: { looks: { none: 1, tried } }, failed });
    expect(sends.map(({ person }) => person)).toEqual(["maker", "ruken", ...Array<string>(tried).fill("maker")]);
  });

  it("holds up nobody's second try when the search answers about another payout for it", async () => {
    await old("co:else");
    await agreed(1000);
    await payday();
    const { id } = await theOne();
    [onSend, onFind] = [
      () => ({ unsure: true }),
      key => (key === id ? { id: "co:else", status: "paid" } : { none: true }),
    ];
    await quietly(hour);
    expect(await quietly(() => hour(later(1)))).toMatchObject({
      did: { looks: { none: 1, odd: 1, tried: 1 } },
      failed: ["look-cash-out-odd"],
    });
    expect(sends.map(({ person }) => person)).toEqual(["maker", "ruken", "maker"]);
  });

  it("goes nowhere once the owner chose another place", async () => {
    await agreed(5000);
    await ledger(tx =>
      changePlace(
        tx,
        { usdc: "0x52908400098527886E0F7030069857D2E4169EE7", network: "Base", last4: "9EE7" },
        "owner",
        NOW,
      ),
    );
    // A wallet beside the bank changes nothing about the bank.
    expect(await asRequest(db, () => rukenPlaces())).toMatchObject([
      { id: "bank" },
      { kind: "usdc", last4: "9EE7", network: "Base" },
    ]);
    await ledger(tx => changePlace(tx, { bank: "fake-bank:other", last4: "0002" }, "owner", NOW));
    await hour();
    expect([sends, await stands()]).toEqual([[], ["left_out", "no-way", "stopped"]]);
  });

  it("waits, and none is asked for, while the search answers about another payout", async () => {
    const askId = await agreed(3000);
    await hour();
    const first = await theOne();
    onFind = () => ({ id: "co:someone-else", status: "paid" });
    // The other number is a payout of a maker's.
    await old("co:someone-else");
    expect(await quietly(() => hour(later(1)))).toMatchObject({
      did: { looks: { odd: 1 } },
      failed: ["look-cash-out-odd"],
    });
    expect([askId, await why(ask(100))]).toEqual([first.run.askId, "odd"]);
    // Once the search explains itself, they go on.
    onFind = key => ({ id: "co:" + key, status: "paid" });
    await asRequest(db, () => askAbout(root, first.id, at(later(2)), port()));
    expect(await why(ask(100, { now: later(2) }))).toBe("kept");
  });

  it("waits when a send was answered with another payout's number, until a search explains that one", async () => {
    await agreed(1000);
    await hour();
    const first = "co:" + (await theOne()).id;
    await agreed(3000, { now: later(0.1) });
    await payday(later(0.1));
    onSend = ({ key, person }) => ({ sent: person === "maker" ? first : "co:" + key });
    expect(await quietly(() => hour(later(0.1)))).toMatchObject({
      did: { sends: { unsure: 1, left: 1 } },
      failed: ["odd"],
    });
    const pay = await db.payout.findFirstOrThrow({ where: { userId: "maker" } });
    expect([pay.state, sends.length]).toEqual(["sending", 2]);
    // The search doesn't find it, and that explains nothing.
    onFind = key => (key === pay.id ? { none: true } : { id: "co:" + key, status: "paid", feeCents: 25 });
    await hour(later(1.1));
    expect([sends.length, (await theOne()).state]).toEqual([2, "ready"]);
    // The hour asks about it again before the cash-out, so that goes at once.
    onFind = key => ({ id: "co:" + key, status: "paid", feeCents: 25 });
    await hour(later(2.1));
    expect([sends.length, sends.at(-1)!.person, (await theOne()).state]).toEqual([3, "ruken", "sent"]);
  });

  it("isn't stopped for good by an old answer: that payout is asked about again", async () => {
    const id = await old(null);
    await db.payoutCall.create({
      data: { payoutId: id, what: "find", answer: "another:co:gone", at: new Date("2026-02-02") },
    });
    // What is wrong with the cash-out itself is said first.
    expect([await why(ask(100)), await why(ask(5001)), await why(ask(100, { wayId: "nowhere" }))]).toEqual([
      "odd",
      "less",
      "way",
    ]);
    expect(await asRequest(db, () => oddPayouts())).toEqual([{ id, own: false }]);
    const asks = (found: Found) => {
      onFind = () => found;
      return asRequest(db, () => askForCashOut(root, at(NOW), port()));
    };
    await old("co:else");
    await quietly(() => asks({ id: "co:else", status: "paid" }));
    expect(await why(ask(100))).toBe("odd");
    await asks({ id: "co:" + id, status: "failed" });
    expect([await asRequest(db, () => oddPayouts()), await why(ask(100))]).toEqual([[], "kept"]);
  });

  it("is sent once an old answer about another payout explains itself, and the hour asks for that", async () => {
    await agreed(100);
    // No daily look asks about one that ended this long ago.
    const id = await old(null);
    await db.payoutCall.create({
      data: { payoutId: id, what: "find", answer: "another:co:gone", at: new Date("2026-02-02") },
    });
    onFind = () => ({ down: true });
    expect(await quietly(hour)).toMatchObject({ did: { sends: { sent: 0, left: 1 } }, failed: [] });
    onFind = key => ({ id: "co:" + key, status: "failed" });
    expect(await hour(later(1))).toMatchObject({ did: { sends: { sent: 1, left: 0 } }, failed: [] });
    expect([await asRequest(db, () => oddPayouts()), sends.map(({ person }) => person)]).toEqual([[], ["ruken"]]);
  });

  it("can go once two people entered what the provider wrote about that answer, for as long as it says the same", async () => {
    const id = await old(null),
      asks = () => quietly(() => asRequest(db, () => askAbout(root, id, at(NOW), port())));
    await old("co:else");
    await old("co:more");
    onFind = () => ({ id: "co:else", status: "paid" });
    const asked = await asks();
    expect([asked.search, await why(ask(100)), await asRequest(db, () => unexplained(at(NOW), id))]).toMatchObject([
      "another:co:else",
      "odd",
      [{ id, state: "failed", odd: true }],
    ]);
    // It was never sent, so there is no number of ours to hold the letter against.
    expect(
      await ledger(tx => coinflowSaid(tx, { payoutId: id, said: "never-sent", number: null }, asked, at(NOW))),
    ).toBe("failed");
    await asks();
    expect([
      await asRequest(db, () => oddPayouts()),
      await asRequest(db, () => unexplained(at(NOW), id)),
      await agreed(100).then(() => "kept"),
    ]).toEqual([[], [], "kept"]);
    // It says something else, so nobody knows again.
    onFind = () => ({ id: "co:more", status: "paid" });
    await asks();
    expect(await asRequest(db, () => oddPayouts())).toEqual([{ id, own: false }]);
    expect(await quietly(hour)).toMatchObject({ did: { sends: { sent: 0, left: 1 } }, failed: [] });
  });

  it("ends while an odd answer holds it up, when the owner chooses another place", async () => {
    await agreed(100);
    await db.payoutCall.create({
      data: { payoutId: await old(null), what: "find", answer: "another:co:gone", at: new Date("2026-02-02") },
    });
    await old("co:gone");
    onFind = () => ({ id: "co:gone", status: "paid" });
    await quietly(hour);
    expect(await stands()).toEqual(["ready", null, "approved"]);
    await ledger(tx => changePlace(tx, { bank: "fake-bank:other", last4: "0002" }, "owner", NOW));
    await hour(later(1));
    expect([sends, await stands()]).toEqual([[], ["left_out", "no-way", "stopped"]]);
  });

  it("puts the money back when it is refused or comes back, and it can be asked for again", async () => {
    [onSend, onFind] = [() => ({ refused: "bank" }), () => ({ none: true })];
    await agreed(5000);
    expect(await quietly(hour)).toMatchObject({ did: { sends: { refused: 1 } }, failed: [] });
    expect([await stands(), await drawn(), await ready()]).toEqual([["failed", "bank", "stopped"], 0, 5000]);

    onSend = ({ key }) => ({ sent: "co:" + key });
    await agreed(5000, { now: later(0.1) });
    await hour(later(0.1));
    expect(await ready()).toBe(0);
    onFind = key => ({ id: "co:" + key, status: "returned", reason: "bank" });
    await hour(later(1));
    expect([(await theOne()).state, await drawn(), await ready()]).toEqual(["returned", 0, 5000]);
  });

  it("stops when the provider holds too little", async () => {
    onSend = () => ({ short: true });
    await agreed(5000);
    expect(await quietly(hour)).toMatchObject({ did: { sends: { refused: 1 } }, failed: ["short"] });
    expect([await stands(), await drawn()]).toEqual([["failed", "short", "stopped"], 0]);
  });

  it("goes once more with the same key when nobody found it, but not to a place the owner left", async () => {
    onSend = () => ({ unsure: true });
    onFind = () => ({ none: true });
    await agreed(5000);
    await quietly(hour);
    expect([(await theOne()).state, await drawn()]).toEqual(["sending", 5000]);
    await quietly(() => hour(later(1)));
    expect(sends.map(({ key, person }) => [key, person])).toEqual(Array(2).fill([(await theOne()).id, "ruken"]));
    await ledger(tx => changePlace(tx, { bank: "fake-bank:other", last4: "0002" }, "owner", later(1)));
    await quietly(() => hour(later(2)));
    expect(sends.length).toBe(2);
    // A day of silence after the last try, and it never went.
    await quietly(() => hour(later(26)));
    expect([await stands(), await ready()]).toEqual([["failed", "not-sent", "stopped"], 5000]);
  });

  it("is asked about before the next one, so one that went after all isn't taken twice", async () => {
    onSend = () => ({ refused: "other" });
    await agreed(5000);
    await quietly(hour);
    expect(await ready()).toBe(5000);
    await asRequest(db, () => askForCashOut(root, at(later(1)), port()));
    expect([(await theOne()).state, await drawn(), await ready()]).toEqual(["paid", 5000, 125]);
    expect(await why(ask(5000, { now: later(1) }))).toBe("less");
  });

  it("asks about one with a written answer before the next is asked for, however long ago it ended, and there is none without an answer", async () => {
    const id = await written(),
      asks = (found: Found) => {
        onFind = () => found;
        return quietly(() => why(asRequest(db, () => askForCashOut(root, at(NOW), port()))));
      };
    // It isn't one that nobody can explain again: only for now nobody knows.
    expect([await asks({ down: true }), await why(ask(5000)), await asRequest(db, () => oddPayouts())]).toEqual([
      "down",
      "down",
      [],
    ]);
    // The search says what it said when that was entered, so it still counts.
    expect([await asks({ id: "co:else", status: "paid" }), await ready()]).toEqual(["kept", 5000]);
    // It went after all, so those ten dollars aren't Ruken's to take a second time.
    expect([
      await asks({ id: "co:" + id, status: "paid", feeCents: 25 }),
      await drawn(),
      await ready(),
      await why(ask(5000)),
    ]).toEqual(["kept", 1000, 4125, "less"]);
  });

  it("asks about that one again right before it sends the next, which waits when nobody answers", async () => {
    const id = await written();
    await agreed(5000);
    onFind = () => ({ down: true });
    expect(await quietly(hour)).toMatchObject({ did: { sends: { sent: 0, leftOut: 0, left: 1 } }, failed: [] });
    onFind = key => ({ id: "co:" + key, status: "paid", feeCents: 25 });
    expect(await hour(later(1))).toMatchObject({ did: { sends: { sent: 0, leftOut: 1 } }, failed: [] });
    expect([
      sends,
      await stands(),
      await drawn(),
      (await db.payout.findUniqueOrThrow({ where: { id } })).state,
    ]).toEqual([[], ["left_out", "less", "stopped"], 1000, "paid"]);
  });

  it.each([40, 85])(
    "asks right before it sends the next about one that was refused %p days ago too, so none of that is taken twice",
    async days => {
      onSend = () => ({ refused: "other" });
      await agreed(5000);
      await quietly(hour);
      const { id } = await theOne(),
        then = later(days * 24);
      await agreed(5000, { now: then });
      await hour(then);
      expect([
        sends.length,
        await stands(),
        (await db.payout.findUniqueOrThrow({ where: { id } })).state,
        await drawn(),
      ]).toEqual([1, ["left_out", "less", "stopped"], "paid", 5000]);
    },
  );

  it("waits for the next hour when there is no time to ask about each of them", async () => {
    await written("co:else");
    await written("co:more");
    await agreed(5000);
    const clock = at(NOW),
      slow: Payouts = {
        ...port(),
        find: async () => {
          clock.advance(7 * 60_000);
          return { none: true };
        },
      };
    expect(await quietly(() => asRequest(db, () => payHour(root, clock, slow, 20)))).toMatchObject({
      did: { sends: { sent: 0, left: 1 } },
      failed: ["cash-out-silent"],
    });
    onFind = () => ({ none: true });
    expect(await hour(later(1))).toMatchObject({ did: { sends: { sent: 1, left: 0 } }, failed: [] });
  });

  it("isn't held up by silence about a maker's payout with a written answer", async () => {
    const id = await old(null);
    await wrote(id, "co:else");
    await db.payoutCall.create({ data: { payoutId: id, what: "find", answer: "down", at: new Date("2027-03-01") } });
    onFind = () => ({ down: true });
    expect(await asRequest(db, () => askForCashOut(root, at(NOW), port()))).toMatchObject({ readyCents: 1_000_000 });
    await agreed(5000);
    expect(await hour()).toMatchObject({ did: { sends: { sent: 1 } }, failed: [] });
  });

  it("keeps back what a maker was paid a second time while nobody answers about the first, as much as they would owe", async () => {
    // $30.00 failed, and they are still owed them. Nobody answers, but as long as they aren't paid again there is nothing to owe.
    const id = await old(null, "failed", 3000),
      looks = (found: Found) => {
        onFind = () => found;
        return asRequest(db, () => askAbout(root, id, at(NOW), port())).catch(() => null);
      };
    // The provider holds $30.00 less than the books say, because the first did go.
    const now = (heldCents?: bigint) => asRequest(db, () => readyNow(undefined, heldCents));
    await looks({ down: true });
    expect(await now()).toMatchObject({ books: { owing: 0n }, ready: { readyCents: 5000n } });
    // They get all of it, with those $30.00 once more, and April has $40.00 for Ruken that could hide it.
    await post(APRIL, ["maker:maker:payable", 30_000n], ["coinflow:held", -30_000n]);
    await post(APRIL, ["coinflow:held", 4000n], ["platform:revenue:extras", -4000n]);
    expect(await now(8500n)).toMatchObject({
      books: { owing: 3000n, held: 11_500n, makers: 0n, fees: 100n },
      ready: { readyCents: 2100n },
    });
    expect(await why(ask(2101))).toBe("less");
    // What they earned since is theirs, and covers that much of it.
    await post(APRIL, ["coinflow:held", 1000n], ["maker:maker:payable", -1000n]);
    expect((await now(9500n)).books).toMatchObject({ owing: 2000n, makers: 1000n });
    await post(APRIL, ["coinflow:held", -1000n], ["maker:maker:payable", 1000n]);
    // It never went, so nobody owes anything. Or it did, and then as much is ready as there was without an answer.
    await looks({ none: true });
    expect(await now(11_500n)).toMatchObject({ books: { owing: 0n }, ready: { readyCents: 5100n } });
    await looks({ id: "co:" + id, status: "paid" });
    expect(await now(8500n)).toMatchObject({ books: { owing: 3000n, held: 8500n }, ready: { readyCents: 2100n } });
  });

  it("asks for what the provider holds, less what it still bills, and stops when it says nothing", async () => {
    onHeld = () => ({ readyCents: 900, comingCents: 50, owedCents: 100 });
    expect(await asRequest(db, () => askForCashOut(root, at(NOW), port()))).toEqual({ readyCents: 800, heardAt: NOW });
    onHeld = () => ({ down: true });
    expect(await why(asRequest(db, () => askForCashOut(root, at(NOW), port())))).toBe("down");
    expect(await why(asRequest(db, () => askForCashOut({ auth: { production: true } } as never, at(NOW))))).toBe("off");
  });

  it("takes the provider's written answer once nobody can explain it", async () => {
    onSend = () => ({ seen: true });
    onFind = () => ({ none: true });
    await agreed(5000);
    await quietly(hour);
    const { id } = await theOne(),
      now = later(30);
    await quietly(() => hour(now));
    expect(await asRequest(db, () => unexplained(at(now)))).toMatchObject([
      { id, userId: null, cents: 5000, state: "sending" },
    ]);
    const asked = (await asRequest(db, () => standsAt(id)))!;
    expect(
      await ledger(tx => coinflowSaid(tx, { payoutId: id, said: "came-back", number: "co:" + id }, asked, at(now))),
    ).toBe("returned");
    expect([await stands(), await drawn(), await ready()]).toEqual([["returned", "bank", "done"], 0, 5000]);
  });
});

describe("where it goes", () => {
  it("is the bank the provider has for Ruken, or a wallet that is one", async () => {
    expect(await rukenPlace(root, { kind: "bank" })).toEqual({ bank: "fake-bank:ruken", last4: "7781" });
    const usdc = "0x52908400098527886E0F7030069857D2E4169EE7";
    expect(await rukenPlace(root, { kind: "usdc", address: usdc })).toEqual({ usdc, network: "Base", last4: "9EE7" });
    expect(await rukenPlace(root, { kind: "usdc", address: usdc.slice(1) })).toBe("address");
    expect(await rukenPlace({ auth: { production: true } } as never, { kind: "bank" })).toBe("off");
    const person = (known: Awaited<ReturnType<Payouts["person"]>>) =>
      rukenPlace(root, { kind: "bank" }, { ...port(), person: async () => known });
    expect([
      await person({ down: true }),
      await person({ check: "passed", bank: null }),
      await person({ check: "waiting", bank: { token: "t", last4: "0001", country: "US" } }),
    ]).toEqual(["down", "none", "none"]);
  });

  it("keeps a place that can't be saved out of the error", async () => {
    const place = { usdc: "0x52908400098527886E0F7030069857D2E4169EE7", network: null as never, last4: "9EE7" };
    const error = await ledger(tx => changePlace(tx, place, "owner", NOW)).then(
      () => null,
      (cause: Error) => cause,
    );
    expect(error?.message).toStartWith("How someone is paid could not be saved: ");
    expect(String(error?.stack) + String(error?.cause)).not.toContain(place.usdc);
  });
});
