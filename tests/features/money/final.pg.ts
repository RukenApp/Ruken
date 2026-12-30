import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { takingsOf } from "../../../src/features/money/adapters.ts";
import { toMonth, type Month } from "../../../src/features/money/calendar.ts";
import { checkMonth } from "../../../src/features/money/daily.ts";
import { sharePool } from "../../../src/features/money/month.ts";
import type { Payouts, Takings } from "../../../src/features/money/ports.ts";
import { postDisputes } from "../../../src/features/money/store/disputes.ts";
import { fansOf } from "../../../src/features/money/store/fans.ts";
import { FIX_ASK, ODD_MONEY } from "../../../src/features/money/store/fixes.ts";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { inLedger, postEntry } from "../../../src/features/money/store/ledger.ts";
import { closeMonths, poolOf, type Difference } from "../../../src/features/money/store/months.ts";
import { finalProblem, makeFinal, readStatement } from "../../../src/features/money/store/statements.ts";
import type { PayoutState } from "../../../src/lib/server/generated/prisma/client.ts";
import { asRequest, booksIn, moneyDay, stoppingAt, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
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
  // A fix of an earlier test would settle this one's dispute.
  await empty(db, "StaffAsk");
});

const root = { auth: { production: false } } as Parameters<typeof checkMonth>[0];
const MARCH = toMonth("2027-03"),
  NOW = "2027-04-10T18:00:00Z",
  HOUR = 3600;
type Report = Exclude<Awaited<ReturnType<Takings["report"]>>, { down: true }>;
const heldNow = async () => (await books.accounts())["coinflow:held"] ?? 0;

interface Says {
  now?: string;
  month?: Month;
  /** What the provider says of a payment's fee, by its id. */
  costs?: Parameters<typeof takingsSaying>[0];
  /** What the provider's list is, made from the right one. */
  report?: (right: Report) => Report | { down: true };
  held?: Payouts["held"];
  /** A payment's fee, when an answer for each id isn't enough. */
  asks?: Takings["costs"];
  clock?: TestClock;
}
/** Checks a month with a provider that holds so many cents more than our books, once what is new is posted. */
async function check(
  more = 0,
  { now = NOW, month = MARCH, costs, report = right => right, held, asks, clock = new TestClock(now) }: Says = {},
) {
  const right = takingsOf(root);
  return asRequest(db, () =>
    checkMonth(root, month, "staff", {
      clock,
      takings: {
        ...takingsSaying(costs),
        ...(asks && { costs: asks }),
        report: async asked => report((await right.report(asked)) as Report),
      },
      payouts: { held: held ?? (async () => ({ readyCents: (await heldNow()) + more, comingCents: 0, owedCents: 0 })) },
    }),
  );
}
async function found(more = 0, says: Says = {}) {
  const answer = await check(more, says);
  if ("problem" in answer) throw new Error(answer.problem);
  return answer;
}
/** Only what differs. */
const differs = async (more = 0, says: Says = {}) => (await found(more, says)).differences;
const heldDiffers = async (more: number, says: Says = {}) =>
  (await differs(more, says)).some(({ what }) => what === "held");

const post = (costs?: Says["costs"], now = NOW) =>
  asRequest(db, () => postPayments(moneyDay(takingsSaying(costs), new Date(now))));
const giveBack = (now = NOW, on = db) => asRequest(on, () => postRefunds(moneyDay(takingsSaying(), new Date(now))));
/** Someone new who pays $9.99 at noon in Chicago on that day. */
async function member(day = "2027-03-05") {
  const userId = await books.person(),
    id = await books.charge(`${day}T18:00:00Z`, { userId });
  return { userId, id };
}
async function close(months = ["2027-03"], now = "2027-04-08T09:17:00Z") {
  await books.addedUp(months);
  expect(await asRequest(db, () => closeMonths(moneyDay(takingsSaying(), new Date(now))))).toMatchObject({
    posted: months.length,
  });
}
const final = (now = NOW, { month = MARCH, on = db } = {}) =>
  asRequest(on, () => inLedger(tx => makeFinal(tx, month, new Date(now))));
const problem = (now = NOW, month = MARCH) =>
  asRequest(db, () => inLedger(tx => finalProblem(tx, month, new Date(now))));
const stateOf = async (period = "2027-03") => (await db.ledgerPeriod.findUnique({ where: { period } }))?.state;
const statements = async (period = "2027-03") =>
  new Map((await db.statement.findMany({ where: { period } })).map(row => [row.makerUserId, readStatement(row)]));
const linesOf = (document?: { lines: { key: string; cents: number }[] }) =>
  Object.fromEntries((document?.lines ?? []).map(({ key, cents }) => [key, cents]));

describe("checking a month", () => {
  it("posts what is new, agrees, and keeps the answer", async () => {
    await member();
    await post();
    expect(await check()).toEqual({ problem: "open" });
    await close();
    const late = await member("2027-03-31");
    expect(await found()).toMatchObject({
      agrees: true,
      differences: [],
      oursCents: 1880,
      theirsCents: 1880,
      waitingPayments: [],
      waitingRefunds: [],
      gone: [],
      back: [],
    });
    expect(await books.entries()).toMatchObject({ ["membership:" + late.id]: "2027-04" });
    expect(await db.monthCheck.findMany()).toMatchObject([
      {
        period: "2027-03",
        oursCents: 1880n,
        theirsCents: 1880n,
        waitingCents: 0n,
        waitingBackCents: 0n,
        goneCents: 0n,
        backCents: 0n,
        entries: 1,
        differences: [],
        agrees: true,
        byId: "staff",
        at: new Date(NOW),
      },
    ]);
  });

  it("writes nothing when the provider can't say, or when there is none", async () => {
    await member();
    await post();
    await close();
    expect(await check(0, { report: () => ({ down: true }) })).toEqual({ problem: "down" });
    expect(await check(0, { held: async () => ({ down: true }) })).toEqual({ problem: "down" });
    expect(await check(0, { held: () => Promise.reject(new Error("no")) })).toEqual({ problem: "down" });
    const silent: Partial<Payouts> = { held: () => new Promise(() => {}) };
    expect(
      await asRequest(db, () =>
        checkMonth(root, MARCH, "staff", { clock: new TestClock(NOW), payouts: silent as Payouts, callMs: 20 }),
      ),
    ).toEqual({ problem: "down" });
    expect(await checkMonth({ auth: { production: true } } as typeof root, MARCH, "staff")).toEqual({ problem: "off" });
    expect(await db.monthCheck.count()).toBe(0);
  });

  it("says nothing while the provider gave no answer about a payment, or there was no time to ask", async () => {
    const { userId } = await member();
    await post();
    await close();
    for (let n = 0; n < 200; n++) await books.charge("2027-04-09T18:00:00Z", { userId });
    // The provider holds $1,880 for these, and $500 is missing. Their price, $1,998, would excuse all of the $1,380 that is left.
    expect(await check(138_000, { asks: () => Promise.reject(new Error("down")) })).toEqual({ problem: "down" });
    // The first answer takes longer than a check may.
    const clock = new TestClock(NOW),
      right = takingsSaying();
    expect(
      await check(0, {
        clock,
        asks: async paid => {
          clock.advance(61_000);
          return right.costs(paid);
        },
      }),
    ).toEqual({ problem: "down" });
    expect([await db.monthCheck.count(), await db.moneyIn.count()]).toEqual([0, 2]);
    expect(await differs(-50_000)).toEqual([{ what: "held", ours: 188_940, theirs: 138_940 }]);
  }, 60_000);

  it("is as old as what it read, also when it waited for the ledger", async () => {
    await member();
    await post();
    await close();
    const clock = new TestClock(NOW),
      done = Promise.withResolvers<void>();
    let checking!: Promise<unknown>;
    await asRequest(db, () =>
      inLedger(async () => {
        checking = check(0, {
          clock,
          held: async () => {
            setTimeout(() => {
              clock.advance(60_000);
              done.resolve();
            }, 100);
            return { readyCents: 940, comingCents: 0, owedCents: 0 };
          },
        });
        await done.promise;
      }),
    );
    expect(await checking).toMatchObject({ agrees: true });
    expect(await db.monthCheck.findFirst()).toMatchObject({ at: new Date("2027-04-10T18:01:00Z") });
  });

  describe("while money moves", () => {
    /** What the provider holds each time it is asked, with something that happens right after it answered. It is a second later then. */
    function moving(happens: (time: number, now: string) => Promise<unknown>, more = 0) {
      const clock = new TestClock(NOW);
      let times = 0;
      const held: Payouts["held"] = async () => {
        const readyCents = (await heldNow()) + more;
        clock.advance(1000);
        await happens(++times, clock.now().toString());
        clock.advance(1000);
        return { readyCents, comingCents: 0, owedCents: 0 };
      };
      return { says: { clock, held } satisfies Says, times: () => times };
    }
    let first: string;
    beforeEach(async () => {
      first = (await member()).id;
      await post();
      await close();
    });

    it("looks once more after a sale was made meanwhile, and posts it", async () => {
      const once = moving(async (time, now) => {
        if (time === 1) await books.charge(now);
      });
      expect(await found(0, once.says)).toMatchObject({ agrees: true, oursCents: 1880, theirsCents: 1880 });
      expect([once.times(), await db.monthCheck.count()]).toEqual([2, 1]);
    });

    it("looks once more after something was posted meanwhile, also when it is older than the check", async () => {
      // The daily job runs at the same time, and posts one from the day before.
      const once = moving(async time => {
        if (time > 1) return;
        await books.charge("2027-04-09T18:00:00Z");
        await post();
      });
      expect(await found(0, once.says)).toMatchObject({ agrees: true, oursCents: 1880, theirsCents: 1880 });
      expect([once.times(), await db.monthCheck.count()]).toEqual([2, 1]);
    });

    it("looks once more after a refund was made meanwhile, which has left the provider already", async () => {
      const once = moving(async time => {
        if (time === 1) await books.refund(first, "2027-04-10T17:59:59Z");
      });
      expect(await found(0, once.says)).toMatchObject({ agrees: true, oursCents: -59, theirsCents: -59 });
      expect(once.times()).toBe(2);
    });

    it("can't say, and writes no difference, when it happens both times", async () => {
      const sales = moving((_, now) => books.charge(now));
      expect(await check(0, sales.says)).toEqual({ problem: "moved" });
      const posted = moving(async () => {
        await books.charge("2027-04-09T18:00:00Z");
        await post();
      });
      expect(await check(0, posted.says)).toEqual({ problem: "moved" });
      expect([sales.times(), posted.times(), await db.monthCheck.count()]).toEqual([2, 2, 0]);
      expect(await found()).toMatchObject({ agrees: true });
    });

    it("still names what is really missing", async () => {
      const sale = moving(async (time, now) => {
        if (time === 1) await books.charge(now);
      }, -500);
      expect(await differs(0, sale.says)).toEqual([{ what: "held", ours: 1880, theirs: 1380 }]);
      const posted = moving(async time => {
        if (time > 1) return;
        await books.charge("2027-04-09T18:00:00Z");
        await post();
      }, -500);
      expect(await differs(0, posted.says)).toEqual([{ what: "held", ours: 2820, theirs: 2320 }]);
    });
  });

  it("finds what is on one list only, twice on one, or of another amount, whichever month it was posted in", async () => {
    const [one, two, three] = [
      (await member()).id,
      (await member("2027-03-06")).id,
      (await member("2027-03-07")).id,
    ].map(id => "pay-" + id) as [string, string, string];
    await books.refund(three.slice(4), "2027-03-20T12:00:00Z");
    await post();
    await giveBack();
    await close();
    const late = "pay-" + (await member("2027-03-31")).id,
      april = "pay-" + (await member("2027-04-02")).id;
    expect(await differs()).toEqual([]);
    const found = await differs(0, {
      report: right => [
        ...right
          .filter(({ id, kind }) => id !== one && id !== late && kind !== "refund")
          .map(row => (row.id === two ? { ...row, cents: 998 } : row)),
        right.find(({ id, kind }) => id === three && kind === "payment")!,
        { id: "theirs", kind: "dispute", cents: 499 },
        { id: april, kind: "payment", cents: 999 },
      ],
    });
    const payment = { what: "payment" as const },
      inOrder = (all: Difference[]) => all.toSorted((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
    expect(inOrder(found)).toEqual(
      inOrder([
        { ...payment, id: one, ours: 999, theirs: null },
        { ...payment, id: late, ours: 999, theirs: null },
        { ...payment, id: two, ours: 999, theirs: 998 },
        { ...payment, id: three, ours: 999, theirs: 1998 },
        { ...payment, id: april, ours: null, theirs: 999 },
        { what: "refund", id: three, ours: 999, theirs: null },
        { what: "dispute", id: "theirs", ours: null, theirs: 499 },
      ]),
    );
    expect(await db.monthCheck.findFirst({ where: { agrees: false } })).toMatchObject({ differences: found });
  });

  it("writes 200 differences down at most, and how many more there are", async () => {
    await member();
    await post();
    await close();
    const theirs = Array.from({ length: 250 }, (_, n) => ({ id: "x" + n, kind: "payment" as const, cents: 1 }));
    const all = await differs(5, { report: right => [...right, ...theirs] });
    expect([all.length, all[0], all.at(-1)]).toEqual([
      201,
      { what: "more", count: 51 },
      { what: "held", ours: 940, theirs: 945 },
    ]);
  });

  it("lets a payment wait for its fee for 14 days, and the provider hold up to its price more", async () => {
    await member();
    await post();
    await close();
    const waits = "pay-" + (await member("2027-03-28")).id,
      says = (now: string): Says => ({ now, costs: { [waits]: { wait: true } } });
    const soon = says("2027-04-10T18:00:00Z");
    for (const more of [0, 940, 999])
      expect(await found(more, soon)).toMatchObject({ agrees: true, waitingPayments: [{ id: waits, cents: 999 }] });
    for (const more of [-1, 1000])
      expect(await differs(more, soon)).toEqual([{ what: "held", ours: 940, theirs: 940 + more }]);
    expect(await differs(0, says("2027-04-12T18:00:00Z"))).toEqual([{ what: "late_payment", id: waits, cents: 999 }]);
    expect(await db.monthCheck.findFirst({ orderBy: { at: "asc" } })).toMatchObject({ waitingCents: 999n });
  });

  it("lets one payment that came as two excuse nothing, as only one of them is money", async () => {
    const maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T18:00:00Z");
    await member();
    await post();
    await close();
    await books.charge("2027-03-28T18:00:00Z", { paymentId: "pay-" + sale });
    expect(await found()).toMatchObject({ agrees: true, waitingPayments: [], waitingCents: 0 });
    expect(await heldDiffers(1)).toBe(true);
  });

  it("knows a payment whose fee was its whole price, which has no entry", async () => {
    await member();
    const whole = "pay-" + (await member("2027-03-06")).id;
    await post({ [whole]: { feeCents: 999, taxCents: 0 } });
    await close();
    expect(await found()).toMatchObject({ agrees: true, oursCents: 940 });
    expect((await db.monthCheck.findFirstOrThrow()).entries).toBe(1);
  });

  it("lets a refund wait for its fee for 14 days, and the provider hold exactly its price less", async () => {
    const { id } = await member();
    await post();
    await close();
    await books.refund(id, "2027-03-28T18:00:00Z");
    const says = (now: string): Says => ({ now, costs: { ["pay-" + id]: { feeCents: 59, taxCents: 0 } } }),
      soon = says("2027-04-10T18:00:00Z");
    expect(await found(-999, soon)).toMatchObject({
      agrees: true,
      waitingPayments: [],
      waitingRefunds: [{ id: "pay-" + id, cents: 999 }],
    });
    expect(await db.monthCheck.findFirst()).toMatchObject({ waitingCents: 0n, waitingBackCents: 999n });
    for (const more of [-1000, -998, 0]) expect(await heldDiffers(more, soon)).toBe(true);
    expect(await differs(0, says("2027-04-12T18:00:00Z"))).toEqual([
      { what: "late_refund", id: "pay-" + id, cents: 999 },
    ]);
  });

  it("looks for nothing that a fix settled, and lets it excuse nothing, but still counts its money", async () => {
    const { id } = await member(),
      maker = await books.person(),
      sale = await books.sale(await books.game(maker), maker, "2027-03-06T18:00:00Z");
    await post();
    await close();
    // One payment that came as two, a refund that never gets a fee, and a dispute about a payment nobody knows.
    const twice = await books.charge("2027-03-28T18:00:00Z", { paymentId: "pay-" + sale });
    await books.refund(id, "2027-03-20T18:00:00Z");
    const says: Says = {
      costs: { ["pay-" + id]: { feeCents: 59, taxCents: 0 } },
      report: right => [
        ...right
          .filter(row => row.id !== "pay-" + sale || row.cents === 499)
          .map(row => (row.kind === "refund" ? { ...row, cents: 998 } : row)),
        { id: "dp", kind: "dispute", cents: 499 },
      ],
    };
    expect(await found(5, says)).toMatchObject({
      waitingPayments: [],
      differences: [
        { what: "payment", id: "pay-" + sale, ours: 1498, theirs: 499 },
        { what: "refund", id: "pay-" + id, ours: 999, theirs: 998 },
        { what: "dispute", id: "dp", ours: null, theirs: 499 },
        { what: "late_refund", id: "pay-" + id, cents: 999 },
        { what: "held", ours: 1395, theirs: 1400 },
      ],
    });
    const at = new Date(NOW),
      ask = {
        kind: FIX_ASK,
        subjectKind: ODD_MONEY,
        why: "Settled.",
        askedById: maker,
        askedAt: at,
        answer: "yes" as const,
        answeredById: await books.person(),
        answeredAt: at,
      };
    await db.staffAsk.createMany({ data: [twice, "refund-" + id, "dp"].map(subjectId => ({ ...ask, subjectId })) });
    expect(await found(0, says)).toMatchObject({ agrees: true, waitingPayments: [], waitingRefunds: [] });
    expect(await differs(5, says)).toEqual([{ what: "held", ours: 1395, theirs: 1400 }]);
    // The sale it came with is in the books, so that one is still looked for, with its own price.
    const lists = (cents?: number): Says => ({
      ...says,
      report: right =>
        (says.report!(right) as Report).flatMap(row =>
          row.id !== "pay-" + sale ? row : cents ? { ...row, cents } : [],
        ),
    });
    expect(await differs(0, lists())).toEqual([{ what: "payment", id: "pay-" + sale, ours: 499, theirs: null }]);
    expect(await differs(0, lists(1498))).toEqual([{ what: "payment", id: "pay-" + sale, ours: 499, theirs: 1498 }]);
    // Without an answer about what is settled, the month can still be checked.
    expect(await found(0, { ...says, asks: () => Promise.reject(new Error("down")) })).toMatchObject({ agrees: true });
  });

  it("counts what giving a payment back cost only once the provider said it", async () => {
    const { id } = await member();
    await post();
    await close();
    await books.refund(id, "2027-04-09T18:00:00Z");
    const says = (refundFeeCents?: number): Says => ({
      costs: { ["pay-" + id]: { feeCents: 59, taxCents: 0, ...(refundFeeCents && { refundFeeCents }) } },
    });
    // The provider took 15 cents for it.
    expect(await heldDiffers(-1014, says())).toBe(true);
    // It says so, and the refund still can't be posted: something else has its key.
    await books.stranger("2027-04", { idempotencyKey: `refund:refund-${id}:fee` });
    expect(await found(-1014, says(15))).toMatchObject({
      agrees: true,
      waitingBackCents: 1014,
      waitingRefunds: [{ id: "pay-" + id, cents: 999 }],
    });
    expect(await heldDiffers(-999, says(15))).toBe(true);
  });

  it("takes off what the provider will still bill, and adds what is on its way in", async () => {
    await member();
    await post();
    await close();
    const holds = (owedCents: number): Says => ({
      held: async () => ({ readyCents: 1000, comingCents: 240, owedCents }),
    });
    expect(await found(0, holds(300))).toMatchObject({ agrees: true, theirsCents: 940 });
    expect(await differs(0, holds(0))).toEqual([{ what: "held", ours: 940, theirs: 1240 }]);
  });
});

describe("payouts nobody is sure of, in a check", () => {
  /** A payout, with what the provider said of it, oldest first. */
  async function payout(
    id: string,
    cents: number,
    state: PayoutState,
    { sendingAt = "2027-04-08T18:00:00Z", said = [] as string[] } = {},
  ) {
    const createdAt = new Date("2027-04-08T12:00:00Z"),
      userId = await books.person();
    const run = await db.payRun.create({
      data: {
        kind: "makers",
        period: "19" + String(10 + (await db.payRun.count())) + "-01",
        state: "approved",
        askId: "ask-" + id,
        count: 1,
        totalCents: cents,
        listHash: "h",
        startsOn: createdAt,
        createdById: "staff",
        createdAt,
      },
    });
    await db.payout.create({
      data: {
        id,
        runId: run.id,
        userId,
        wayId: "way",
        cents,
        sentCents: cents,
        state,
        sendingAt: new Date(sendingAt),
        createdAt,
        ...(state !== "sending" && { providerId: "their-" + id }),
      },
    });
    for (const [n, answer] of said.entries())
      await db.payoutCall.create({
        data: { payoutId: id, what: "find", answer, at: new Date(+createdAt + (n + 1) * 60_000) },
      });
  }
  /** What a payout cost. */
  const cost = (id: string, cents: bigint) =>
    asRequest(db, () =>
      inLedger(tx =>
        postEntry(tx, {
          key: `payout:${id}:cost`,
          period: toMonth("2027-04"),
          kind: "payout_cost",
          lines: [
            ["platform:costs", cents],
            ["coinflow:held", -cents],
          ],
        }),
      ),
    );
  beforeEach(async () => {
    await member();
    await post();
    await close();
    await db.ledgerPeriod.create({ data: { period: "2027-04" } });
    await cost("earlier", 25n);
  });

  it("stops while one was sent less than a day ago", async () => {
    await payout("fresh", 186_200, "sending", { sendingAt: "2027-04-10T17:00:00Z" });
    expect(await differs()).toEqual([{ what: "sending", id: "fresh", cents: 186_200 }]);
    expect(await heldDiffers(-186_200)).toBe(true);
  });

  it("lets one sent two days ago explain its whole amount with a fee, and nothing else", async () => {
    await payout("old", 186_200, "sending");
    expect(await found()).toMatchObject({ agrees: true, gone: [] });
    for (const more of [-186_200, -186_210, -186_225])
      expect(await found(more)).toMatchObject({ agrees: true, gone: ["old"], goneCents: -more, backCents: 0 });
    expect(
      await db.monthCheck.findFirst({ where: { goneCents: { gt: 0 } }, orderBy: { goneCents: "desc" } }),
    ).toMatchObject({ goneCents: 186_225n, backCents: 0n, agrees: true });
    // $500 is missing, and then a cent too few, a cent too many, and more than there should be.
    for (const more of [-50_000, -186_199, -186_226, 1])
      expect(await differs(more)).toEqual([{ what: "held", ours: 915, theirs: 915 + more }]);
  });

  it("finds which of two left", async () => {
    await payout("large", 186_200, "sending");
    await payout("small", 10_000, "sending");
    expect(await found(-10_025)).toMatchObject({ agrees: true, gone: ["small"] });
    expect((await found(-196_250)).gone.toSorted()).toEqual(["large", "small"]);
    expect(await heldDiffers(-196_251)).toBe(true);
  });

  it("lets one that is stuck be back whole, with its own fee or without it", async () => {
    await payout("stuck", 5000, "paid", { said: ["paid", "stuck", "down", "asking"] });
    await cost("stuck", 20n);
    expect(await found()).toMatchObject({ agrees: true, back: [] });
    for (const more of [5000, 5020])
      expect(await found(more)).toMatchObject({ agrees: true, back: ["stuck"], backCents: more, goneCents: 0 });
    for (const more of [4999, 5010, 5021, -1]) expect(await heldDiffers(more)).toBe(true);
    expect(
      await db.monthCheck.findFirst({ where: { backCents: { gt: 0 } }, orderBy: { backCents: "asc" } }),
    ).toMatchObject({ backCents: 5000n, goneCents: 0n });
  });

  it("explains nothing by one whose last answer isn't stuck, by one that is owed again, or by one of too many", async () => {
    await payout("paid", 5000, "paid", { said: ["stuck", "paid"] });
    await payout("failed", 6000, "failed", { said: ["stuck"] });
    for (const more of [5000, 6000]) expect(await heldDiffers(more)).toBe(true);
    for (let n = 0; n < 4; n++) {
      await payout("old" + n, 7000 + 100 * n, "sending");
      // The third is still few enough.
      if (n === 2) expect(await found(-7100)).toMatchObject({ agrees: true, gone: ["old1"] });
    }
    expect([await heldDiffers(-7100), await heldDiffers(0)]).toEqual([true, false]);
  });
});

describe("making a month final", () => {
  /** That many hours of one game, 3 a day at most, from 6 March on. */
  async function hours(userId: string, gameId: string, all: number) {
    for (let day = 6, left = all; left > 0; day++, left -= 3)
      await books.played(userId, gameId, `2027-03-${String(day).padStart(2, "0")}`, Math.min(left, 3) * HOUR);
  }
  /** A month with one member brought by a maker, whose game they play, and one sale: 235 for the fan, 235 for the game and 319. */
  async function small() {
    const maker = await books.person(),
      game = await books.game(maker),
      { userId, id } = await member();
    await books.brought(userId, maker, "2027-03-05T18:00:00Z");
    await hours(userId, game, 1);
    await books.sale(game, maker, "2027-03-06T18:00:00Z");
    await post();
    await close();
    return { maker, game, userId, id };
  }

  it("shares the month of section 2.4 to the cent, writes its statements, and answers a second press the same", async () => {
    const [fern, other, friend] = [await books.person(), await books.person(), await books.person()],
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
    ] as const;
    for (const [n, [inMoss, inBog, inHop]] of played.entries()) {
      const { userId } = await member();
      if (!n) await books.brought(userId, fern, "2027-03-05T18:00:00Z");
      for (const [id, all] of [
        [moss, inMoss],
        [bog, inBog],
        [hop, inHop],
      ] as const)
        await hours(userId, id, all);
    }
    for (let n = 0; n < 2; n++) await books.sale(moss, fern, "2027-03-06T18:00:00Z");
    const at = new Date("2027-02-10T18:00:00Z"),
      ask = await db.shareAsk.create({ data: { studioUserId: fern, state: "agreed", askedAt: at, endedAt: at } });
    await db.splitVersion.create({
      data: {
        studioUserId: fern,
        fromPeriod: "2027-03",
        askId: ask.id,
        at,
        shares: {
          create: [
            { userId: fern, percent: 85 },
            { userId: friend, percent: 15 },
          ],
        },
      },
    });
    await post();
    await close();
    const pool = await asRequest(db, () => inLedger(tx => poolOf(tx, MARCH)));
    expect(await found()).toMatchObject({ agrees: true, oursCents: 10_310 });
    expect(await final()).toEqual({ studios: 2, cents: 5338 });

    const made = await statements(),
      ferns = made.get(fern)!;
    expect([...made.keys()].sort()).toEqual([fern, other].sort());
    expect(linesOf(ferns)).toEqual({
      [`sales:${moss}`]: 998,
      [`fees:${moss}`]: -88,
      [`ruken:${moss}`]: -272,
      [`pool:${moss}`]: 1540,
      [`pool:${bog}`]: 822,
      fans: 235,
    });
    expect(ferns).toMatchObject({
      month: "2027-03",
      makerUserId: fern,
      cents: 3235,
      rates: [{ number: 1, extraPercent: 70, poolPercent: 50, fanPercent: 50 }],
    });
    expect(ferns.lines.find(({ key }) => key === `pool:${moss}`)).toMatchObject({ gameId: moss, seconds: 50 * HOUR });
    expect(Object.fromEntries(ferns.people.map(({ userId, cents }) => [userId, cents]))).toEqual({
      [fern]: 2750,
      [friend]: 485,
    });
    expect(made.get(other)).toMatchObject({
      lines: [{ key: `pool:${hop}`, cents: 2103, seconds: 23 * HOUR }],
      cents: 2103,
      people: [{ userId: other, percent: 100, cents: 2103 }],
    });

    // The provider's 10,310 are the makers' 5,338 and Ruken's 4,972, and nothing is left of the month.
    const accounts = {
      "coinflow:held": 10_310,
      [`maker:${fern}:payable`]: -2750,
      [`maker:${friend}:payable`]: -485,
      [`maker:${other}:payable`]: -2103,
      "platform:revenue:extras": -272,
      "platform:revenue:premium": -4700,
    };
    expect(await books.accounts()).toEqual(accounts);
    expect(await books.accounts("pool:2027-03")).toEqual({ "pool:premium:2027-03": 4700, "studios:2027-03": -4700 });
    expect(await books.accounts(`release:2027-03:${fern}`)).toEqual({
      "studios:2027-03": 3235,
      [`maker:${fern}:payable`]: -2750,
      [`maker:${friend}:payable`]: -485,
    });
    expect(await db.poolRun.findUnique({ where: { period: "2027-03" } })).toMatchObject({
      poolCents: 4700n,
      carryCents: 0n,
      members: 10,
    });
    expect(
      Object.fromEntries(
        (await db.poolShare.findMany()).map(({ gameId, makerUserId, amountCents, seconds }) => [
          gameId,
          [makerUserId, Number(amountCents), seconds],
        ]),
      ),
    ).toEqual({ [moss]: [fern, 1540, 50 * HOUR], [bog]: [fern, 822, 30 * HOUR], [hop]: [other, 2103, 23 * HOUR] });
    expect(await db.ledgerPeriod.findUnique({ where: { period: "2027-03" } })).toMatchObject({
      state: "final",
      finalAt: new Date(NOW),
    });
    expect(sharePool(await asRequest(db, () => inLedger(tx => poolOf(tx, MARCH))))).toEqual(sharePool(pool));

    const entries = await books.entries();
    expect(await final("2027-05-20T18:00:00Z")).toEqual({ studios: 2, cents: 5338 });
    expect([
      await problem("2027-05-20T18:00:00Z"),
      await books.entries(),
      await books.accounts(),
      await db.statement.count(),
    ]).toEqual([null, entries, accounts, 2]);
  });

  it("refuses for each reason there is, and changes nothing", async () => {
    await member();
    await post();
    const refuses = async (why: string, now = NOW, month = MARCH) => {
      const before = await books.entries();
      expect(await problem(now, month)).toBe(why as never);
      await expect(final(now, { month })).rejects.toThrow(why);
      expect([await books.entries(), await db.statement.count(), await db.poolRun.count()]).toEqual([before, 0, 0]);
      expect(await stateOf(month)).not.toBe("final");
    };
    await refuses("open");
    await refuses("open", NOW, toMonth("2027-02"));
    await close();
    await refuses("unchecked");
    await found(0, { now: "2027-04-09T18:00:00Z" });
    await refuses("early", "2027-04-10T04:59:59Z");
    expect(await problem("2027-04-10T05:00:00Z")).toBeNull();
    // A day after the check, to the minute.
    expect(await problem("2027-04-10T17:59:59Z")).toBeNull();
    await refuses("unchecked", "2027-04-10T18:00:00Z");
    await found(0, { now: "2027-04-10T18:00:00Z" });
    await found(1, { now: "2027-04-10T18:01:00Z" });
    await refuses("differs", "2027-04-10T18:02:00Z");
    await found(0, { now: "2027-04-10T18:03:00Z" });
    // Something puts an entry into it after its check.
    await books.stranger("2027-03", { idempotencyKey: "fix:late" });
    await refuses("moved", "2027-04-10T18:04:00Z");
  });

  it("goes in order", async () => {
    await member();
    await post();
    await close(["2027-03", "2027-04"], "2027-05-08T09:17:00Z");
    const april = toMonth("2027-04"),
      now = "2027-05-10T18:00:00Z";
    for (const month of [MARCH, april]) await found(0, { now, month });
    expect(await problem(now, april)).toBe("earlier");
    await final(now);
    // Nobody played in March, so all of its pool went on to April, and none of that is an entry of April's.
    expect([await books.accounts("carry:2027-03"), await problem(now, april)]).toEqual([
      { "pool:premium:2027-03": 470, "pool:premium:2027-04": -470 },
      null,
    ]);
    expect(await final(now, { month: april })).toEqual({ studios: 0, cents: 0 });
    expect(await books.accounts()).toEqual({
      "coinflow:held": 940,
      "platform:revenue:premium": -470,
      "pool:premium:2027-05": -470,
    });
  });

  it("keeps a refund between closing and final in its month's shares, with no fan's part", async () => {
    const { maker, game, id } = await small();
    await books.refund(id, "2027-04-09T12:00:00Z");
    await giveBack();
    expect(await found()).toMatchObject({ agrees: true });
    expect(await final()).toEqual({ studios: 1, cents: 789 });
    expect(linesOf((await statements()).get(maker))).toEqual({
      [`sales:${game}`]: 499,
      [`fees:${game}`]: -44,
      [`ruken:${game}`]: -136,
      [`pool:${game}`]: 470,
    });
    expect(await db.studioLine.count()).toBe(0);
    // April's pool gave all 470 back, and it goes on below zero until there is money in it.
    expect((await books.accounts())["pool:premium:2027-04"]).toBe(470);
    await books.addedUp(["2027-04"]);
    await asRequest(db, () => closeMonths(moneyDay(takingsSaying(), new Date("2027-05-08T09:17:00Z"))));
    const now = "2027-05-10T18:00:00Z",
      april = toMonth("2027-04");
    await found(0, { now, month: april });
    expect(await final(now, { month: april })).toEqual({ studios: 0, cents: 0 });
    expect(await db.poolRun.findUnique({ where: { period: "2027-04" } })).toMatchObject({
      poolCents: -470n,
      carryCents: -470n,
    });
    expect(await books.accounts("carry:2027-04")).toEqual({
      "pool:premium:2027-04": -470,
      "pool:premium:2027-05": 470,
    });
  });

  it("shows a maker the same of their fans as their statements, through a refund and a lost dispute that is turned round", async () => {
    const maker = await books.person(),
      game = await books.game(maker),
      [stays, refunded, disputed] = [await member(), await member(), await member()];
    for (const { userId } of [stays, refunded, disputed]) {
      await books.brought(userId, maker, "2027-03-05T18:00:00Z");
      await hours(userId, game, 1);
    }
    /** What Bring a fan says of each month, the newest first, and that it is what the statements add up to. */
    const says = async () => {
      const made = await db.statement.findMany({ where: { makerUserId: maker }, orderBy: { period: "desc" } }),
        { months } = (await asRequest(db, () => fansOf(maker)))!;
      expect(months as object[]).toEqual(
        made.map(readStatement).map(({ month, lines }) => ({
          month,
          cents: lines
            .filter(({ key, gameId }) => key === "fans" || (/^(fan|dispute)-back:/.test(key) && !gameId))
            .reduce((all, { cents }) => all + cents, 0),
        })),
      );
      return Object.fromEntries(months.map(({ month, cents }) => [month, cents]));
    };
    const provider = (state: "lost" | "won", now: string) =>
      asRequest(db, () =>
        postDisputes(
          moneyDay(
            {
              ...takingsSaying(),
              disputes: async () => [
                {
                  id: "dp",
                  paymentId: "pay-" + disputed.id,
                  cents: 999,
                  feeCents: 0,
                  reason: "fraudulent",
                  openedAt: new Date("2027-04-11T12:00:00Z"),
                  respondBy: new Date("2027-05-11T12:00:00Z"),
                  state,
                },
              ],
            },
            new Date(now),
          ),
        ),
      );
    /** Closes a month and makes it final. The provider's list isn't what this is about, so its check is written down as one that agreed. */
    const finish = async (period: string, closes: string, at: string) => {
      await close([period], closes);
      const none = {
        oursCents: 0n,
        theirsCents: 0n,
        waitingCents: 0n,
        waitingBackCents: 0n,
        goneCents: 0n,
        backCents: 0n,
      };
      await db.monthCheck.create({
        data: {
          ...none,
          period,
          entries: await db.journalEntry.count({ where: { period } }),
          differences: [],
          agrees: true,
          byId: "staff",
          at: new Date(at),
        },
      });
      await final(at, { month: toMonth(period) });
    };
    await post();
    expect(await says()).toEqual({});
    await finish("2027-03", "2027-04-08T09:17:00Z", NOW);
    expect(await says()).toEqual({ "2027-03": 705 });

    // Both parts go back in April, which is open, so the page says nothing of it yet.
    await books.refund(refunded.id, "2027-04-12T08:00:00Z");
    await giveBack("2027-04-12T09:17:00Z");
    await provider("lost", "2027-04-12T09:17:00Z");
    expect(
      await db.studioLine.count({ where: { makerUserId: maker, kind: "fan_back", period: "2027-04", cents: -235 } }),
    ).toBe(2);
    expect(await says()).toEqual({ "2027-03": 705 });
    await finish("2027-04", "2027-05-08T09:17:00Z", "2027-05-10T18:00:00Z");
    expect(await says()).toEqual({ "2027-04": -470, "2027-03": 705 });

    await provider("won", "2027-05-12T09:17:00Z");
    expect(await says()).toEqual({ "2027-04": -470, "2027-03": 705 });
    await finish("2027-05", "2027-06-08T09:17:00Z", "2027-06-10T18:00:00Z");
    expect(await says()).toEqual({ "2027-05": 235, "2027-04": -470, "2027-03": 705 });
  });

  it("keeps all of it or none, wherever it stops", async () => {
    await small();
    await found();
    const before = [await books.accounts(), await books.entries()];
    const nothing = async () => {
      expect([await books.accounts(), await books.entries()]).toEqual(before);
      expect([
        await db.statement.count(),
        await db.poolRun.count(),
        await db.poolShare.count(),
        await db.studioLine.count(),
        await stateOf(),
      ]).toEqual([0, 0, 0, 0, "closed"]);
    };
    let stops = 0;
    for (let done = false; !done;) {
      done = await final(NOW, { on: stoppingAt(db, stops + 1) }).then(
        () => true,
        (error: Error) => {
          expect(error.message).toBe("stopped");
          return false;
        },
      );
      if (!done) await nothing();
      expect(done ? stops : ++stops).toBeLessThan(12);
    }
    // The fan's line, the run, its shares, the statement, and the pool's entry and what the maker is owed, each with its lines.
    expect([stops, await stateOf()]).toEqual([8, "final"]);
  });

  it("keeps none of it when what comes after it in the same transaction fails", async () => {
    await small();
    await found();
    const before = await books.entries();
    await expect(
      asRequest(db, () =>
        inLedger(async tx => {
          await makeFinal(tx, MARCH, new Date(NOW));
          throw new Error("the ask");
        }),
      ),
    ).rejects.toThrow("the ask");
    expect([await books.entries(), await db.statement.count(), await stateOf()]).toEqual([before, 0, "closed"]);
  });

  it("is made once by two presses at the same moment", async () => {
    const { maker } = await small();
    await found();
    expect(await Promise.all([final(), final()])).toEqual([
      { studios: 1, cents: 789 },
      { studios: 1, cents: 789 },
    ]);
    expect([await db.statement.count(), (await books.accounts())[`maker:${maker}:payable`]]).toEqual([1, -789]);
  });

  it("puts a refund that comes at the same moment in the open month, whichever is first", async () => {
    const { maker, id } = await small();
    await found();
    await books.refund(id, "2027-04-10T17:00:00Z");
    const [, refunded] = await Promise.all([final(), giveBack()]);
    expect([refunded.posted, await stateOf(), (await books.entries())["refund:refund-" + id]]).toEqual([
      1,
      "final",
      "2027-04",
    ]);
    const accounts = await books.accounts();
    // The maker was paid the fan's 235 and owes them in April, or never got them and has them in the game's part.
    const fan = await db.studioLine.count({ where: { kind: "fan" } });
    expect([
      accounts["studios:2027-03"],
      accounts["studios:2027-04"],
      accounts["pool:premium:2027-04"],
      accounts[`maker:${maker}:payable`],
    ]).toEqual(fan ? [undefined, 235, 235, -789] : [undefined, undefined, 470, -789]);
  });

  it("has no statement for a maker who is gone, and one at zero for a maker who is here", async () => {
    const [gone, here] = [await books.person(), await books.person()],
      [theirs, own] = [await books.game(gone), await books.game(here)];
    await member();
    await books.sale(theirs, gone, "2027-03-06T18:00:00Z");
    const whole = "pay-" + (await books.sale(own, here, "2027-03-06T18:00:00Z"));
    await db.user.update({ where: { id: gone }, data: { status: "deleted" } });
    await post({ [whole]: { feeCents: 499, taxCents: 0 } });
    await close();
    await found();
    expect(await final()).toEqual({ studios: 1, cents: 0 });
    expect(linesOf((await statements()).get(here))).toEqual({
      [`sales:${own}`]: 499,
      [`fees:${own}`]: -499,
      [`ruken:${own}`]: 0,
    });
    expect(Object.keys(await books.entries()).filter(key => key.startsWith("release:"))).toEqual([]);
  });

  it("takes a total below zero off what each person earns", async () => {
    const maker = await books.person();
    await member();
    await post();
    await asRequest(db, () =>
      inLedger(tx =>
        postEntry(tx, {
          key: "fix:ask",
          period: MARCH,
          kind: "correction",
          lines: [
            ["platform:costs", -700n],
            ["studios:2027-03", 700n],
          ],
        }),
      ),
    );
    await db.studioLine.create({
      data: {
        makerUserId: maker,
        period: "2027-03",
        kind: "fix",
        refId: "ask",
        cents: -700,
        says: "Counted twice.",
        aboutPeriod: "2027-02",
        at: new Date(NOW),
      },
    });
    await close();
    await found();
    expect(await final()).toEqual({ studios: 1, cents: -700 });
    expect((await statements()).get(maker)).toMatchObject({
      cents: -700,
      lines: [{ key: "fix:ask", cents: -700, says: "Counted twice.", aboutPeriod: "2027-02" }],
    });
    expect((await books.accounts())[`maker:${maker}:payable`]).toBe(700);
  });

  it("doesn't go final when its lines and its entries don't add up", async () => {
    await small();
    await db.studioLine.create({
      data: {
        makerUserId: await books.person(),
        period: "2027-03",
        kind: "fix",
        refId: "no-entry",
        cents: 5,
        says: "Five.",
        aboutPeriod: "2027-03",
        at: new Date(NOW),
      },
    });
    await found();
    await expect(final()).rejects.toThrow("2027-03");
    expect([await stateOf(), await db.statement.count()]).toEqual(["closed", 0]);
  });

  it("knows a statement that isn't the one it wrote", async () => {
    await small();
    await found();
    await final();
    const { document, totalsHash } = await db.statement.findFirstOrThrow();
    expect(readStatement({ document, totalsHash }).cents).toBe(789);
    expect(() => readStatement({ document: { ...(document as object), cents: 790 }, totalsHash })).toThrow();
  });
});
