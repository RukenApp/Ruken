import { afterAll, beforeAll, expect, it } from "bun:test";
import { addMonths, paydayOf, toMonth, type Month } from "../../../src/features/money/calendar.ts";
import type { Asked } from "../../../src/features/money/looks.ts";
import { readStatement } from "../../../src/features/money/store/statements.ts";
import { moneyWorld } from "../../support/money-world.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every cent that came in is somewhere: what everyone is owed, what they were paid, what is held or on its way, what open months and the pool have, and
// Ruken's part. That holds whatever happens and in whatever order. So here it happens by chance, and after each thing the books are worked out once
// more from the rows of the payments, disputes, statements, holds and payouts, which know nothing of the accounts. Money and each statement have to say the same as the books.

let database: TestDatabase, db: TestDatabase["prisma"], world: ReturnType<typeof moneyWorld>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  world = moneyWorld(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const FIRST = toMonth("2027-03"),
  MONTHS = 5;
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
/** Payouts whose money left us, or is about to. */
const AWAY: readonly string[] = ["sending", "sent", "paid"];

/** The books as they stand, against the rows. `after` is all that happened, for whoever has to find out why. */
async function addsUp(after: string) {
  const [paid, backs, refunds, disputes, lines, months, statements, holds, payouts, accounts] = await Promise.all([
    db.moneyIn.findMany(),
    db.moneyBack.findMany(),
    db.membershipRefund.findMany(),
    db.moneyDispute.findMany(),
    db.studioLine.findMany(),
    db.ledgerPeriod.findMany(),
    db.statement.findMany(),
    db.moneyHold.findMany({ include: { parts: true } }),
    db.payout.findMany(),
    world.books.accounts(),
  ]);
  const should: Record<string, number> = {},
    add = (account: string, cents: number) => {
      should[account] = (should[account] ?? 0) + cents;
    };
  const final = new Set(months.filter(({ state }) => state === "final").map(({ period }) => period));

  for (const { kind, cents, feeCents, rukenCents, makersCents, makerUserId, period } of paid) {
    add("coinflow:held", cents - feeCents);
    add("ruken", -rukenCents);
    if (kind === "extra" && !final.has(period)) add(`studios:${period}`, -makersCents);
    if (kind === "extra") expect(makerUserId, after).not.toBeNull();
  }
  for (const { cents } of refunds) add("coinflow:held", -cents);
  for (const { state, cents } of disputes) {
    if (state !== "won") add("coinflow:held", -cents);
    if (state === "open" || state === "answered") add("bank:disputed", cents);
  }
  // What Ruken gave back, with what nobody else could, or got again.
  for (const { kind, rukenCents, lostCents } of backs)
    add("ruken", (kind === "reversed" ? -1 : 1) * (rukenCents + lostCents));
  for (const { kind, period, cents } of lines) {
    // A fan's line is written as its month goes final, so it is on its statement.
    if (!final.has(period)) add(`studios:${period}`, -cents);
    if (kind === "fix") add("ruken", cents);
  }
  // Someone's statements gave them all this. What of it isn't owed any more is held, went back to the pool, or is on its way or there.
  for (const statement of statements)
    for (const { userId, cents } of readStatement(statement).people) add(`maker:${userId}:payable`, -cents);
  // The part of someone whose account was gone when a hold was let go is in a hold of its own by now.
  for (const { id, state, cents, parts } of holds) {
    if (state === "held") add(`held:${id}`, -cents);
    if (state !== "paid") for (const { userId, cents } of parts) add(`maker:${userId}:payable`, cents);
  }
  // One that is nobody's pay is Ruken's own cash-out.
  for (const { userId, state, sentCents } of payouts.filter(({ state }) => AWAY.includes(state))) {
    add(userId ? `maker:${userId}:payable` : "ruken", sentCents!);
    add(state === "sending" ? "payouts:sending" : "coinflow:held", -sentCents!);
  }

  const is: Record<string, number> = {},
    pools: [string, number][] = [];
  for (const [account, cents] of Object.entries(accounts)) {
    if (account.startsWith("pool:premium:")) pools.push([account.slice(-7), cents]);
    else if (account.startsWith("platform:")) is.ruken = (is.ruken ?? 0) + cents;
    else is[account] = cents;
  }
  const some = (all: Record<string, number>) => Object.fromEntries(Object.entries(all).filter(([, cents]) => cents));
  expect(some(is), after).toEqual(some(should));
  // The pool has what is left, and no month that is final keeps any of it.
  expect(sum(Object.values(accounts)), after).toBe(0);
  expect(
    pools.filter(([month]) => final.has(month)),
    after,
  ).toEqual([]);
}

/** Cashes out all that is ready for Ruken. Whatever is owed to anyone, waits or is on its way is still there after it, and someone who owes Ruken takes nothing off that. */
let cashedOut = 0;
async function cashesOut(after: string) {
  const cents = await world.cashesOut();
  if (!cents) return "nothing is ready";
  cashedOut++;
  const { "coinflow:held": there = 0, ...others } = await world.books.accounts();
  const owed = -sum(
    Object.entries(others)
      .filter(([account, cents]) => cents < 0 && !account.startsWith("platform:"))
      .map(([, cents]) => cents),
  );
  expect(there, `${after}, and Ruken cashed out ${cents}`).toBeGreaterThanOrEqual(owed);
  return cents;
}

/** What each of these reads on Money and on every statement, against the books and against each other. */
async function readsTheSame(people: readonly string[], after: string) {
  const owed = await world.owed(...people),
    parts = await db.moneyHoldPart.findMany({ include: { hold: true } });
  // Whoever got a payout that was taken for lost may have been paid that month twice. Then nobody can say any more which month a payout was for.
  const late = (
    await db.journalEntry.findMany({
      where: { idempotencyKey: { contains: ":arrived:" } },
      select: { idempotencyKey: true },
    })
  ).map(({ idempotencyKey }) => idempotencyKey.split(":")[1]!);
  const twice = new Set(
    (await db.payout.findMany({ where: { id: { in: late } }, select: { userId: true } })).map(({ userId }) => userId),
  );
  const studioOf = new Map(
    (await db.statement.findMany({ select: { id: true, makerUserId: true } })).map(({ id, makerUserId }) => [
      id,
      makerUserId,
    ]),
  );
  for (const [at, userId] of people.entries()) {
    const page = await world.seen(userId);
    if (!page?.pay) {
      expect([owed[at], page?.pay ?? null], after).toEqual([0, null]);
      continue;
    }
    const mine = parts.filter(part => part.userId === userId),
      heldNow = sum(mine.filter(({ hold }) => hold.state === "held").map(({ cents }) => cents));
    expect([page.pay.cents, sum(page.pay.held.map(({ cents }) => cents))], after).toEqual([owed[at]!, heldNow]);

    for (const row of page.studios.flatMap(({ statements }) => statements)) {
      const one = (await world.statement(row.id, userId))!,
        studio = studioOf.get(row.id)!,
        of = mine.filter(({ hold }) => hold.studioUserId === studio && hold.period === row.month);
      const you = one.people.find(({ you }) => you),
        what = `${userId} reads ${row.month} of ${studio} after ${after}`;
      expect(sum(one.lines.map(({ cents }) => cents)), what).toBe(one.cents);
      expect(sum(one.people.map(({ cents }) => cents)), what).toBe(one.cents);
      expect(one.fake, what).toBe(sum(of.filter(({ hold }) => hold.state === "fake").map(({ cents }) => cents)));
      // Money says that a month is paid when its statement does with nothing beside it, and then none of it is owed any more.
      const whole = one.paid !== null && !one.fake && !you?.mine;
      expect([row.mine === "paid", row.paidOn], what).toEqual([whole, whole ? one.paid : null]);
      if (whole && !twice.has(userId))
        expect(
          (await world.owedOf(studio, row.month))!.sharers.find(sharer => sharer.userId === userId)!.owed,
          what,
        ).toBe(0);
      if (of.some(({ hold }) => hold.state === "held")) expect(["part", "waits"], what).toContain(row.mine);
    }
  }
}

it.each([1, 2, 3, 4, 5, 6, 7, 8])(
  "every cent is somewhere, whatever happens to makers' money in whatever order: seed %i",
  async seed => {
    let state = seed * 104_729;
    const next = (below: number) => ((state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0) >>> 8) % below;
    const chance = (percent: number) => next(100) < percent,
      pick = <T>(list: readonly T[]) => list[next(list.length)]!;

    await world.begin(`${FIRST}-02T18:00:00Z`);
    const studios: { maker: string; game: string }[] = [],
      people: string[] = [],
      gone: string[] = [],
      log: string[] = [];
    for (let n = 0; n < 2; n++) {
      const maker = await world.payee();
      studios.push({ maker, game: await world.books.game(maker) });
      people.push(maker, await world.payee());
    }
    const here = () => people.filter(one => !gone.includes(one)),
      open = () => studios.filter(({ maker }) => !gone.includes(maker));
    /** Every payment, with what the bank says of it, or that it was given back. */
    const payments: { id: string; is: "extra" | "membership"; said?: "open" | "won" | "lost" | "refunded" }[] = [];
    let month: Month = FIRST;

    const ACTS: Record<string, () => Promise<unknown>> = {
      sale: async () => {
        const { maker, game } = pick(open());
        payments.push({ id: await world.sale(maker, game), is: "extra" });
      },
      member: async () => {
        const { maker, game } = pick(open());
        payments.push({ id: await world.member(game, chance(50) ? maker : undefined), is: "membership" });
      },
      fix: async () => {
        const cents = (chance(70) ? 1 : -1) * (1 + next(9000));
        await world.fix(pick(open()).maker, cents);
        return cents;
      },
      bank: async () => {
        const one = pick(payments.filter(({ said }) => said !== "refunded"));
        if (!one) return "nothing";
        const said = !one.said
          ? pick(["open", "lost", "won"] as const)
          : one.said === "lost"
            ? ("won" as const)
            : one.said === "open"
              ? pick(["lost", "won"] as const)
              : ("lost" as const);
        await world.bank(one.id, said);
        one.said = said;
        return `${one.id} ${said}`;
      },
      refund: async () => {
        const one = pick(payments.filter(({ is, said }) => is === "membership" && !said));
        if (!one) return "nothing";
        await world.refund(one.id);
        one.said = "refunded";
        return one.id;
      },
      shares: async () => {
        const { maker } = pick(open()),
          other = pick(here().filter(one => one !== maker)),
          percent = pick([10, 33, 50, 67, 100]);
        if (!other) return "nobody";
        await world.shares(maker, addMonths(month, 1), {
          [other]: percent,
          ...(percent < 100 && { [maker]: 100 - percent }),
        });
        return `${maker} gives ${other} ${percent}`;
      },
      hold: async () => {
        const one = pick(
          await db.statement.findMany({
            select: { makerUserId: true, period: true },
            orderBy: [{ period: "asc" }, { makerUserId: "asc" }],
          }),
        );
        if (!one) return "nothing";
        const game = chance(40) ? studios.find(({ maker }) => maker === one.makerUserId)!.game : null;
        return `${one.period} of ${one.makerUserId} ${JSON.stringify(await world.hold(one.makerUserId, toMonth(one.period), game))}`;
      },
      end: async () => {
        const one = pick(
            await db.moneyHold.findMany({ where: { state: "held" }, orderBy: [{ at: "asc" }, { cents: "asc" }] }),
          ),
          how = chance(60) ? ("pay" as const) : ("fake" as const);
        return one ? `${one.id} ${how} ${await world.end(one.id, how)}` : "nothing";
      },
      payout: async () => {
        const one = pick(
          await db.payout.findMany({
            where: { state: { in: [...AWAY, "failed", "returned"] as Asked[] } },
            orderBy: [{ createdAt: "asc" }, { userId: "asc" }],
          }),
        );
        if (!one) return "nothing";
        const to = pick<readonly Asked[]>(
          {
            sending: [["sent"], ["sent", "paid"], ["failed"], ["sent", "returned"]],
            sent: [["paid"], ["paid"], ["failed"], ["returned"]],
            paid: [["returned"]],
            failed: [["sent"], ["sent", "paid"]],
            returned: [["sent", "paid"]],
          }[one.state as Asked] as Asked[][],
        );
        await world.moves(one.id, ...to);
        return `${one.userId ?? "Ruken"} ${one.state} to ${to.at(-1)}`;
      },
      leave: async () => {
        // One of the four at most, so that somebody is left to share with. It can be the maker of a studio.
        if (gone.length || !chance(25)) return "nobody";
        const one = pick(here());
        await world.leaves(one);
        gone.push(one);
        return one;
      },
    };
    /** The first are likelier: without money there is nothing to happen to. */
    const LIKELY = [
      "sale",
      "member",
      "fix",
      "fix",
      "bank",
      "bank",
      "refund",
      "shares",
      "hold",
      "hold",
      "end",
      "end",
      "payout",
      "payout",
      "leave",
    ];
    const does = async (what: string, act: () => Promise<unknown>) => {
      log.push(`${what} (${(await act()) ?? "done"})`);
      await addsUp(log.join(", "));
    };
    async function acts(count: number) {
      for (let n = 0; n < count; n++) {
        const what = pick(LIKELY);
        await does(what, ACTS[what]!);
      }
      await readsTheSame(here(), log.join(", "));
    }

    await does("sale", ACTS.sale!);
    for (let n = 0; n < MONTHS; n++, month = addMonths(month, 1)) {
      const before = addMonths(month, -1),
        day = (of: string) => world.to(`${month}-${of}`);
      day("05");
      // A few small payments never make up for what the fixes and the disputes cost Ruken. Half of the seeds have a month that does, so there is something to cash out.
      if (seed % 2 === 0)
        await does("a big payment", async () => {
          payments.push({ id: await world.member(open()[0]!.game, undefined, 99_900), is: "membership" });
        });
      await acts(6);
      if (n) {
        day("10");
        await does(`${before} is final`, () => world.final(before));
        await acts(4);
        world.to(paydayOf(before));
        await does(`the payday of ${before}`, async () => (await world.lists(before)) && (await world.sends()));
        await does("Ruken's cash-out", () => cashesOut(log.join(", ")));
      }
      day("20");
      await acts(6);
    }
  },
  240_000,
);

it("had money of Ruken's own to cash out somewhere in all that", () => {
  expect(cashedOut).toBeGreaterThan(0);
});
