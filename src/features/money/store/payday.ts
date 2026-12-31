import { createHash } from "node:crypto";
import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma, type Payout, type PayRun } from "../../../lib/server/generated/prisma/client.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import { monthOf, paydayOf, toMonth, type Day, type Month } from "../calendar.ts";
import { mayGoAgain, notFound, type Asked } from "../looks.ts";
import type { WayEnd } from "../month.ts";
import { isListed, payState, unconfirmed, wayFor, type Payee, type PayState, type SavedWay } from "../pay-state.ts";
import { isAmount, RUKEN } from "../cash-out.ts";
import type { Payouts, Way } from "../ports.ts";
import { shareOut } from "../sums.ts";
import {
  CashOutRefused,
  cashOutStops,
  cashOutWaits,
  oddOnes,
  readyNow,
  rukenWay,
  silentOnes,
  type HeldReady,
} from "./cash-out.ts";
import { payWaits } from "./creator-lines.ts";
import { inLedger, openMonth, postEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { splitsOf } from "./shares.ts";
import { markWay } from "./ways.ts";
import { alarm } from "../../../lib/server/alarm.ts";

// The payday list: who is paid, how much, and on which bank or wallet. One person asks and another says yes. Each of those changes runs
// inside the transaction of the ask or of its answer, under the ledger's lock, which is taken before the ask's row. Then what goes before
// and after each payout is sent. Ruken's own cash-out is a list too, with one payout and no person on it. Nothing here sends money: `payday.ts` does, between two transactions.

/**
 * `off`: there is no provider. `down`: it can't say what it holds. `no-month`: no month is final. `already`: this payday has a list.
 * `nobody`: nobody can be paid. `old`: what the provider holds was heard too long ago. `short`: the list is more than it holds ready. `over`: the list isn't waiting for this any more.
 * `own`: whoever asked can't say yes too. `changed`: someone started or agreed to another list than the one there is.
 */
export type PaydayProblem =
  "off" | "down" | "no-month" | "already" | "nobody" | "old" | "short" | "over" | "own" | "changed";
/** Nothing of the press is kept. `missingCents` comes with `short`. */
export class PaydayRefused extends Error {
  override readonly name = "PaydayRefused";
  // Written out, as in FixRefused, for the preview's seed.
  readonly problem: PaydayProblem;
  readonly missingCents: bigint;
  constructor(problem: PaydayProblem, missingCents = 0n) {
    super(problem);
    this.problem = problem;
    this.missingCents = missingCents;
  }
}

const PAYABLE = { startsWith: "maker:", endsWith: ":payable" } as const;

/**
 * What months that aren't final yet already take from people who are leaving: their part of each studio's month that is below zero. The
 * pool's part of such a month isn't known, and a month above zero doesn't make up for another, so this can keep back too much. What is
 * kept back too much is paid once that month is final.
 */
export async function lossesOf(tx: LedgerTx, people: readonly string[]): Promise<Map<string, bigint>> {
  const losses = new Map<string, bigint>();
  if (!people.length) return losses;
  const shared = await tx.splitVersion.findMany({
    where: { shares: { some: { userId: { in: [...people] } } } },
    distinct: ["studioUserId"],
    select: { studioUserId: true },
  });
  const studios = [...new Set([...people, ...shared.map(({ studioUserId }) => studioUserId)])];
  const months = await tx.$queryRaw<{ studio: string; month: string; cents: bigint }[]>`
    SELECT made."studio", made."month", sum(made."cents")::bigint AS "cents" FROM (
      SELECT "makerUserId" AS "studio", "period" AS "month", "makersCents" AS "cents" FROM "MoneyIn" WHERE "makerUserId" = ANY(${studios})
      UNION ALL SELECT "makerUserId", "period", "cents" FROM "StudioLine" WHERE "makerUserId" = ANY(${studios})
    ) made WHERE NOT EXISTS (SELECT 1 FROM "LedgerPeriod" p WHERE p."period" = made."month" AND p."state" = 'final')
    GROUP BY made."studio", made."month" HAVING sum(made."cents") < 0`;
  const sharesOf = await splitsOf(studios, tx);
  for (const { studio, month, cents } of months) {
    const parts = shareOut(
      cents,
      new Map(sharesOf(studio, toMonth(month)).map(({ userId, percent }) => [userId, BigInt(percent)])),
    );
    for (const userId of people) losses.set(userId, (losses.get(userId) ?? 0n) - (parts.get(userId) ?? 0n));
  }
  return losses;
}

/**
 * What each person can be paid from final months, below zero when they owe it. Money that is held and money that is on its way have
 * left this account already. A creator waits for players' paid days to end. Someone leaving waits for open months' losses.
 * Both may be here at zero, and neither wait turns a positive balance into a debt.
 */
async function owedNow(tx: LedgerTx, clock: Clock, only?: readonly string[]): Promise<Map<string, bigint>> {
  const sums = await tx.journalLine.groupBy({
    by: ["account"],
    where: { account: only ? { in: only.map(id => `maker:${id}:payable`) } : PAYABLE },
    _sum: { amount: true },
  });
  const owed = new Map(
    sums
      .map(
        ({ account, _sum }) =>
          [account.slice(PAYABLE.startsWith.length, -PAYABLE.endsWith.length), -(_sum.amount ?? 0n)] as const,
      )
      .filter(([, cents]) => cents),
  );
  const people = [...owed].filter(([, cents]) => cents > 0n).map(([userId]) => userId);
  const leaving = await tx.moneyLeaving.findMany({ where: { userId: { in: people } }, select: { userId: true } });
  const losses = await lossesOf(
    tx,
    leaving.map(({ userId }) => userId),
  );
  const waits = await payWaits(tx, people, new Date(clock.epochMs()));
  for (const userId of people) {
    const left = owed.get(userId)! - (losses.get(userId) ?? 0n) - (waits.get(userId) ?? 0n);
    owed.set(userId, left > 0n ? left : 0n);
  }
  return owed;
}

/** Someone with everything `payState()` asks about them, and what their own page says of each way, the newest first. */
export interface PersonOwed extends Payee {
  userId: string;
  ways: (SavedWay & WayEnd & { id: string })[];
}

/**
 * Whose pay was refused on two lists or more for something about them, or for a reason the provider didn't name, with nothing sent to them since,
 * or, of `only` these people, whose was. No bank or wallet is to blame, so nothing tells them what to do, and a person at Ruken has to look.
 */
export async function refusedTwice(only?: readonly string[], tx: LedgerTx = prisma()): Promise<Set<string>> {
  const rows = await tx.$queryRaw<{ userId: string }[]>(Prisma.sql`
    SELECT no."userId" FROM "Payout" no WHERE no."userId" ${only === undefined ? Prisma.sql`IS NOT NULL` : Prisma.sql`= ANY(${[...only]})`} AND no."state" IN ('failed', 'returned') AND no."reason" IN ('person', 'other')
      AND NOT EXISTS (SELECT 1 FROM "Payout" went WHERE went."userId" = no."userId" AND went."state" IN ('sent', 'paid') AND went."createdAt" >= no."createdAt")
    GROUP BY no."userId" HAVING count(DISTINCT no."runId") > 1`);
  return new Set(rows.map(({ userId }) => userId));
}

/**
 * Every payout that failed or came back and whose last answer was about another payout, of any month, or of `only` these people, and each of `silentOnes()`.
 * Nobody knows what became of that money, so whoever it was for is on no list until the provider says something about their own payout, or two people enter what it wrote.
 */
export async function unsettled(only?: readonly string[], tx?: LedgerTx): Promise<{ id: string; userId: string }[]> {
  const odd = (await oddOnes(tx, { people: only })).filter(({ state }) => state === "failed" || state === "returned");
  return [...odd, ...(await silentOnes(only ?? "makers", tx))].flatMap(({ id, userId }) =>
    userId ? [{ id, userId }] : [],
  );
}

/** Each payout whose silence keeps this one from going, because both are for the same person. None for a cash-out by Ruken, which `heardFirst()` asks for. */
export async function silentBefore(id: string): Promise<string[]> {
  const { userId } = await prisma().payout.findUniqueOrThrow({ where: { id }, select: { userId: true } });
  return userId ? (await silentOnes([userId])).map(({ id }) => id) : [];
}

/** Each of these people, by their id, with what they are owed. `only` says whom `refusedTwice()` and `unsettled()` have to look at. */
async function peopleWith(
  tx: LedgerTx,
  owed: ReadonlyMap<string, bigint>,
  clock: Clock,
  only?: readonly string[],
): Promise<PersonOwed[]> {
  const twice = await refusedTwice(only, tx),
    asking = new Set((await unsettled(only, tx)).map(({ userId }) => userId));
  const people = await tx.user.findMany({
    where: { id: { in: [...owed.keys()] } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      status: true,
      adultOn: true,
      moneyLeaving: { select: { userId: true } },
      payoutPerson: { select: { check: true, tax: true } },
      holds: { where: heldAt(new Date(clock.epochMs())), take: 1, select: { id: true } },
      payouts: { where: { state: "sending" }, take: 1, select: { id: true } },
      payoutWays: {
        orderBy: { addedAt: "desc" },
        select: {
          id: true,
          kind: true,
          last4: true,
          addedAt: true,
          refusedAt: true,
          confirmAskedAt: true,
          confirmedAt: true,
        },
      },
    },
  });
  return people.map(({ id, status, adultOn, moneyLeaving, payoutPerson, holds, payouts, payoutWays }) => ({
    userId: id,
    off: false,
    onHold: holds.length > 0,
    inFlight: payouts.length > 0 || asking.has(id),
    owedCents: owed.get(id)!,
    // A deleted account has no birthday any more. What stops its pay is that it has no way.
    under18: status !== "deleted" && !isAdultOn(adultOn, clock),
    ways: payoutWays,
    check: payoutPerson?.check ?? "none",
    tax: payoutPerson?.tax ?? "none",
    leaving: !!moneyLeaving,
    refusedTwice: twice.has(id),
  }));
}

/**
 * Everyone who is owed money or owes it, by their id, or `only` one person. The list and the send both read this, so both leave out the
 * same money. The send asks again about the one way it was listed with, so it puts that in place of `ways`.
 */
export async function peopleOwed(tx: LedgerTx, clock: Clock = systemClock, only?: string): Promise<PersonOwed[]> {
  const ids = only === undefined ? only : [only];
  return peopleWith(tx, await owedNow(tx, clock, ids), clock, ids);
}
/** The same of each of these people, also of those who are owed nothing. Money and a statement read it, so nobody is told another amount than payday pays. */
export async function payeesOf(
  ids: readonly string[],
  clock: Clock = systemClock,
  tx: LedgerTx = prisma(),
): Promise<Map<string, PersonOwed>> {
  const owed = await owedNow(tx, clock, ids);
  return new Map(
    (await peopleWith(tx, new Map(ids.map(id => [id, owed.get(id) ?? 0n])), clock, ids)).map(person => [
      person.userId,
      person,
    ]),
  );
}

/** The newest final month, which is the one that is paid next. */
async function newestFinal(tx: LedgerTx): Promise<Month | null> {
  const last = await tx.ledgerPeriod.findFirst({
    where: { state: "final" },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  return last && toMonth(last.period);
}

/** Someone to ask about before a list: their ID check, their tax form, or both. */
export interface ToAsk {
  userId: string;
  check: boolean;
  tax: boolean;
}
/** After this long a good answer is asked for again. */
const GOOD_MS = 30 * 86_400_000;
/**
 * Everyone the next list would pay if their ID check and tax form are good, and for whom either isn't, or was last said to be over 30 days
 * ago. Those with one that isn't good are first, because the old ones are paid also when there is no time to ask. Each press has an order
 * of its own, so nobody is behind the same silent people twice.
 */
export async function notChecked(clock: Clock = systemClock): Promise<ToAsk[]> {
  const db = prisma(),
    month = await newestFinal(db),
    now = clock.epochMs();
  if (!month) return [];
  const due = (await peopleOwed(db, clock)).filter(person =>
    isListed(payState({ ...person, check: "passed", tax: "done" }, month)),
  );
  const said = new Map(
    (
      await db.payoutPerson.findMany({
        where: { userId: { in: due.map(({ userId }) => userId) } },
        select: { userId: true, checkAt: true, taxAt: true },
      })
    ).map(row => [row.userId, row]),
  );
  const isOld = (at?: Date | null) => !at || now - at.getTime() > GOOD_MS;
  return due
    .map(({ userId, check, tax }) => ({
      userId,
      check: check !== "passed" || isOld(said.get(userId)?.checkAt),
      tax: tax !== "done" || isOld(said.get(userId)?.taxAt),
      turn:
        (check === "passed" && tax === "done" ? "1" : "0") +
        createHash("sha256")
          .update(userId + " " + now)
          .digest("hex"),
    }))
    .filter(({ check, tax }) => check || tax)
    .sort((a, b) => (a.turn < b.turn ? -1 : 1))
    .map(({ userId, check, tax }) => ({ userId, check, tax }));
}

/** One person on a payday's page: what they are owed, whether they are paid, and if not the reason. `pay-no` is paid, and refused twice before, so someone has to look at it first. */
export interface PaydayPerson {
  userId: string;
  owedCents: bigint;
  state: PayState;
  wayId: string | null;
}
/** The same of someone who is on a list. */
export type OnList = Pick<PaydayPerson, "userId" | "owedCents" | "wayId">;
/** Everyone a month's payday looks at. A page that shows it before there is a list, or again later, reads it as things are then. */
export const whoIsPaid = async (tx: LedgerTx, month: Month, clock: Clock = systemClock): Promise<PaydayPerson[]> =>
  (await peopleOwed(tx, clock)).map(person => {
    const state = payState(person, month);
    return {
      userId: person.userId,
      owedCents: person.owedCents,
      state,
      wayId: isListed(state) ? wayFor(person.ways, month)!.id : null,
    };
  });

/** A person with a creator statement counts as a creator, including when they also make games. */
export async function paidCreators(ids: string[], month: Month): Promise<Set<string>> {
  const rows = await prisma().creatorStatement.groupBy({
    by: ["creatorUserId"],
    where: { creatorUserId: { in: ids }, period: { lte: month }, ledgerPeriod: { state: "final" } },
  });
  return new Set(rows.map(row => row.creatorUserId));
}

/** Only aggregate counts leave the store. Refunds count people, even when a payment covered several games. */
export async function creatorLooks(month: Month) {
  return prisma().$queryRaw<
    { id: string; open: boolean; people: number; games: number; few: boolean; young: boolean; refunded: boolean }[]
  >`
    WITH recent AS (
      SELECT period FROM "LedgerPeriod" WHERE state = 'final' AND period <= ${month} ORDER BY period DESC LIMIT 3
    ), counts AS (
      SELECT p."creatorUserId" AS id, count(*) AS n, count(DISTINCT p."playerUserId")::int AS people,
        count(DISTINCT p."gameId")::int AS games,
        count(DISTINCT p."playerUserId") FILTER (WHERE p.period = ${month} AND u."createdAt" > p.at - interval '30 days') * 2
          > count(DISTINCT p."playerUserId") FILTER (WHERE p.period = ${month}) AS young,
        count(DISTINCT p."playerUserId") FILTER (WHERE p.period = ${month} AND EXISTS (
          SELECT FROM "MoneyBack" b WHERE b."moneyInId" = p."moneyInId" AND b.kind = 'refund'
        )) >= 3 AS refunded
      FROM "PlayerCounted" p JOIN recent USING (period) JOIN "User" u ON u.id = p."playerUserId"
      GROUP BY p."creatorUserId"
    )
    SELECT id, EXISTS (SELECT FROM "User" creator WHERE creator.id = counts.id AND creator.status <> 'deleted') AS open,
      people, games, n >= 3 AND people * 2 <= n AS few, young, refunded
    FROM counts WHERE young OR refunded OR (n >= 3 AND people * 2 <= n) ORDER BY id`;
}

/** What the second person says yes to. */
export interface AgreedList {
  count: number;
  totalCents: bigint;
  hash: string;
}

/** The hash covers the month, and for each person who they are, how much they get and which way it goes. A way is never edited: another bank is another row. */
function sumUp(month: string, payouts: readonly { userId: string | null; cents: number; wayId: string }[]): AgreedList {
  const lines = payouts.map(({ userId, cents, wayId }) => JSON.stringify([userId, cents, wayId])).sort();
  return {
    count: payouts.length,
    totalCents: payouts.reduce((all, { cents }) => all + BigInt(cents), 0n),
    hash: createHash("sha256")
      .update([month, ...lines].join("\n"))
      .digest("hex"),
  };
}
/** Each payout a month's list has for these people. */
const payoutsFor = (people: readonly PaydayPerson[]) =>
  people.flatMap(({ userId, owedCents, wayId }) => (wayId ? [{ userId, wayId, cents: Number(owedCents) }] : []));
/** What a list for these people comes to, for the page that shows it before anybody starts it. */
export const listOf = (month: Month, people: readonly PaydayPerson[]): AgreedList => sumUp(month, payoutsFor(people));
const same = (a: AgreedList, b: AgreedList) =>
  a.count === b.count && a.totalCents === b.totalCents && a.hash === b.hash;

export interface PaydayList extends AgreedList {
  runId: string;
  month: Month;
  /** The first day any of it is sent. */
  startsOn: Day;
  people: PaydayPerson[];
  /** Earlier months whose list this one took the place of. */
  closed: string[];
}

/** What the provider holds can change, so a list is made with what it said this long ago at most. */
const HEARD_MS = 2 * 60_000;
/**
 * Makes the list for the newest final month, for `askId`, the ask it goes with. `cash` is what `askForPayday()` heard just before, and `saw` the list that whoever starts it was shown: another one is never made. It throws
 * `PaydayRefused` when there can't be a list, and then no ask is kept either. An older month's list that wasn't sent yet ends here, as
 * all of that is still owed and so is in this one.
 */
export async function buildPayday(
  tx: LedgerTx,
  askId: string,
  byId: string,
  cash: { readyCents: number; heardAt: Date },
  clock: Clock = systemClock,
  saw?: AgreedList,
): Promise<PaydayList> {
  const month = await newestFinal(tx);
  if (!month) throw new PaydayRefused("no-month");
  const startsOn = paydayOf(month),
    now = new Date(clock.epochMs());
  if (await tx.payRun.count({ where: { kind: "makers", period: month, state: { not: "stopped" } } }))
    throw new PaydayRefused("already");
  if (now.getTime() - cash.heardAt.getTime() > HEARD_MS) throw new PaydayRefused("old");

  // One that was only asked for ends also when nobody is left on it, so its ask doesn't wait for good.
  const older = await tx.payRun.findMany({
    where: { kind: "makers", OR: [{ state: "asked" }, { state: "approved", payouts: { some: { state: "ready" } } }] },
    orderBy: { period: "asc" },
  });
  for (const run of older) await endRun(tx, run, `The list for ${month} took its place`, byId, now);

  const people = await whoIsPaid(tx, month, clock);
  const payouts = payoutsFor(people).map(payout => ({ ...payout, createdAt: now }));
  if (!payouts.length) throw new PaydayRefused("nobody");
  const { hash, ...sums } = sumUp(month, payouts),
    missing = sums.totalCents - BigInt(cash.readyCents);
  if (saw && !same({ ...sums, hash }, saw)) throw new PaydayRefused("changed");
  if (missing > 0n) throw new PaydayRefused("short", missing);
  const { id } = await tx.payRun.create({
    select: { id: true },
    data: {
      kind: "makers",
      period: month,
      askId,
      ...sums,
      listHash: hash,
      startsOn: new Date(startsOn),
      createdById: byId,
      createdAt: now,
      payouts: { createMany: { data: payouts } },
    },
  });
  return { runId: id, month, startsOn, ...sums, hash, people, closed: older.map(({ period }) => period) };
}

/**
 * The second yes. It sends nothing: the hourly job does, from the list's first day on. `alone` is whether nobody else at work could say
 * it, which only staff knows. Then whoever asked may, also with their own pay on the list. In the transaction that answers the ask.
 */
export async function approvePayday(
  tx: LedgerTx,
  askId: string,
  agreed: AgreedList,
  by: { userId: string; alone: boolean },
  clock: Clock = systemClock,
): Promise<void> {
  const run = await tx.payRun.findFirst({ where: { kind: "makers", askId } });
  if (run?.state !== "asked") throw new PaydayRefused("over");
  if (run.createdById === by.userId && !by.alone) throw new PaydayRefused("own");
  // The payouts themselves are what is sent, so they are added up again.
  const kept = sumUp(
    run.period,
    await tx.payout.findMany({
      where: { runId: run.id, state: "ready" },
      select: { userId: true, cents: true, wayId: true },
    }),
  );
  if (!same(kept, agreed) || !same(kept, { count: run.count, totalCents: run.totalCents, hash: run.listHash }))
    throw new PaydayRefused("changed");
  await tx.payRun.update({ where: { id: run.id }, data: { state: "approved", approvedAt: new Date(clock.epochMs()) } });
}

/**
 * Makes the list for a cash-out: one payout, to the bank or wallet that the owner chose for Ruken. `heard` is what `askForCashOut()` heard just before. It throws `CashOutRefused` when there
 * can't be one, and then no ask is kept either. A second one waits until the first has gone or is over.
 */
export async function buildCashOut(
  tx: LedgerTx,
  askId: string,
  byId: string,
  { cents, wayId }: { cents: number; wayId: string },
  heard: HeldReady,
  clock: Clock = systemClock,
): Promise<void> {
  const now = new Date(clock.epochMs()),
    month = monthOf(now.getTime()),
    ready = BigInt(heard.readyCents);
  if (await tx.payRun.count({ where: { kind: "ruken", state: { in: ["asked", "approved"] } } }))
    throw new CashOutRefused("open");
  if (now.getTime() - heard.heardAt.getTime() > HEARD_MS) throw new CashOutRefused("old");
  if (!isAmount(cents)) throw new CashOutRefused("less", (await readyNow(tx, ready)).ready.readyCents);
  const stops = await cashOutStops(tx, { cents, wayId }, ready);
  if (stops) throw stops;
  const { hash, ...sums } = sumUp(month, [{ userId: null, cents, wayId }]);
  await tx.payRun.create({
    data: {
      kind: "ruken",
      period: month,
      askId,
      ...sums,
      listHash: hash,
      startsOn: today(clock),
      createdById: byId,
      createdAt: now,
      payouts: { create: { cents, wayId, createdAt: now } },
    },
  });
}

/** The second yes to a cash-out. What is ready is worked out again, from the books as they are now. The hourly job then sends it. `alone` is as for a payday. */
export async function approveCashOut(
  tx: LedgerTx,
  askId: string,
  by: { userId: string; alone: boolean },
  clock: Clock = systemClock,
): Promise<void> {
  const run = await tx.payRun.findFirst({ where: { kind: "ruken", askId }, include: { payouts: true } }),
    payout = run?.payouts[0];
  if (run?.state !== "asked" || !payout) throw new CashOutRefused("over");
  if (run.createdById === by.userId && !by.alone) throw new CashOutRefused("own");
  const stops = await cashOutStops(tx, payout, null);
  if (stops) throw stops;
  await tx.payRun.update({ where: { id: run.id }, data: { state: "approved", approvedAt: new Date(clock.epochMs()) } });
}

/**
 * Ends a list that is asked or approved, so a new one can be made at once: Stop, by the list's id, or a No or a take-back, by its ask's.
 * What wasn't sent never is. `sending` is how many were on their way already and can't be called back. A cash-out is one payout, so once that is on its way there is nothing to stop.
 */
export async function stopPayday(
  tx: LedgerTx,
  which: { id: string } | { askId: string },
  why: string,
  byId: string,
  clock: Clock = systemClock,
): Promise<{ leftOut: number; sending: number }> {
  const run = await tx.payRun.findFirst({ where: which });
  if (run?.state !== "asked" && run?.state !== "approved") throw new PaydayRefused("over");
  if (run.kind === "ruken" && !(await tx.payout.count({ where: { runId: run.id, state: "ready" } })))
    throw new PaydayRefused("over");
  return endRun(tx, run, why, byId, new Date(clock.epochMs()));
}

/** Why a list was stopped by the provider's own answer. The page has words of its own for it. */
export const HELD_TOO_LITTLE = "The provider holds too little to go on";
/** Stops a list. What was refused on it so far is weighed here, as no hour comes back to it, and nobody whose account is deleted keeps a bank or a wallet for it. */
async function endRun(tx: LedgerTx, { id, askId }: PayRun, why: string, byId: string, now: Date) {
  // An ask that still waits is taken back. After a No it has its answer already.
  await tx.staffAsk.updateMany({
    where: { id: askId, answer: null },
    data: { answer: "taken_back", answeredById: byId, answeredAt: now },
  });
  await tx.payRun.update({ where: { id }, data: { state: "stopped", why, endedAt: now } });
  const { count } = await tx.payout.updateMany({
    where: { runId: id, state: "ready" },
    data: { state: "left_out", reason: "stopped", endedAt: now },
  });
  await weigh(tx, id, now);
  for (const gone of await tx.user.findMany({
    where: { status: "deleted", payoutWays: { some: {} }, payouts: { some: { runId: id } } },
    select: { id: true },
  }))
    await dropWays(tx, gone.id, now);
  return { leftOut: count, sending: await tx.payout.count({ where: { runId: id, state: "sending" } }) };
}

/** Whether staff paused payday. No row means that nobody ever did. */
export const isPaused = async (db: LedgerTx) =>
  !!(await db.staffSwitch.findUnique({ where: { name: "payouts" }, select: { off: true } }))?.off;
/** Today in Chicago, as a column that holds a day reads back. */
const today = (clock: Clock) => new Date(chicagoDayOf(clock.epochMs()));

/** Every payout that may be sent now: two people agreed to its list, the list's day has come, and payday isn't paused. A cash-out by Ruken comes after everyone's pay. */
export async function payoutsDue(clock: Clock = systemClock): Promise<string[]> {
  const db = prisma();
  if (await isPaused(db)) return [];
  const due = await db.payout.findMany({
    where: { state: "ready", run: { state: "approved", startsOn: { lte: today(clock) } } },
    orderBy: [{ run: { kind: "asc" } }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  return due.map(({ id }) => id);
}

/** Holds a payout and its list until the transaction ends, the list first. Only under the ledger's lock. */
export async function holdPayout(tx: LedgerTx, id: string) {
  await tx.$queryRaw`SELECT r."id" FROM "PayRun" r WHERE r."id" = (SELECT p."runId" FROM "Payout" p WHERE p."id" = ${id}) FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "Payout" WHERE "id" = ${id} FOR UPDATE`;
  return tx.payout.findUniqueOrThrow({ where: { id }, include: { run: true } });
}

/** How long one hour's run may take. */
export const RUN_MS = 8 * 60_000;
/** After this many refusals with nothing sent in between, what we ask is more likely wrong than all of these people's banks. */
export const MOST_REFUSED = 5;

/** What a refusal was about. A bank and a wallet are one reason: when both are refused at once it is as likely how we send to either. */
const reasonOf = (answer: string) => (answer === "refused:bank" || answer === "refused:wallet" ? "way" : answer);

interface FirstAnswer {
  id: string;
  runId: string;
  wayId: string;
  state: string;
  endedAt: Date | null;
  at: Date;
  answer: string;
}
/** What the provider answered the first call for each payout of a list, or for each one to a bank or wallet, in the order they were sent. One whose first call got no answer that was kept isn't in it. */
async function firstAnswers(tx: LedgerTx, of: { runId: string } | { wayId: string }): Promise<FirstAnswer[]> {
  // Everyone on a list was added at one moment, so `payoutsDue()` has them in the order of their ids too.
  const sent = await tx.payout.findMany({
    where: { ...of, sendingAt: { not: null } },
    orderBy: [{ sendingAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      runId: true,
      wayId: true,
      state: true,
      endedAt: true,
      sendingAt: true,
      calls: { where: { what: "send" }, orderBy: { at: "asc" }, select: { answer: true } },
    },
  });
  return sent.flatMap(({ sendingAt, calls, ...payout }) => {
    const answers = calls.map(({ answer }) => answer),
      second = answers.indexOf("asking", answers.indexOf("asking") + 1);
    const answer = answers.slice(0, second < 0 ? undefined : second).find(answer => answer !== "asking");
    return sendingAt && answer ? [{ ...payout, at: sendingAt, answer }] : [];
  });
}

/**
 * The refusals that say more about what we ask than about these people: five in a row with nothing sent in between, or all of one hour's
 * when there were two or more and each had the same reason. An answer that wasn't clear says nothing either way.
 */
function likelyOurs(answers: readonly FirstAnswer[]): Set<string> {
  const hours: FirstAnswer[][] = [];
  for (const one of answers.filter(({ answer }) => answer !== "unsure" && answer !== "seen")) {
    const hour = hours.at(-1);
    if (hour && one.at.getTime() - hour[0]!.at.getTime() < RUN_MS) hour.push(one);
    else hours.push([one]);
  }
  return new Set(
    hours
      .flatMap(hour => {
        if (
          hour.length > 1 &&
          hour.every(({ answer }) => answer.startsWith("refused:") && reasonOf(answer) === reasonOf(hour[0]!.answer))
        )
          return hour;
        const rows: FirstAnswer[][] = [[]];
        for (const one of hour) {
          if (one.answer.startsWith("refused:")) rows.at(-1)!.push(one);
          else rows.push([]);
        }
        return rows.filter(row => row.length >= MOST_REFUSED).flat();
      })
      .map(({ id }) => id),
  );
}

/**
 * What a list's refusals come to. Each bank or wallet that was refused is marked, but for the refusals that are likelier our mistake. Of those one is marked when
 * it was refused on another list too, or someone with a bad bank would be refused for ever and never know. While a first call is still out nothing is marked, as
 * its answer can change what the others say. Whatever comes of that payout asks this again, and so does every way a list can end. It answers
 * the payouts that were refused for what is likelier our mistake. Doing it again changes nothing.
 */
async function weigh(tx: LedgerTx, runId: string, now: Date): Promise<Set<string>> {
  const answers = await firstAnswers(tx, { runId }),
    ours = likelyOurs(answers);
  if (
    await tx.payout.count({
      where: {
        runId,
        state: "sending",
        sendingAt: { gt: new Date(now.getTime() - RUN_MS) },
        calls: { none: { what: "send", answer: { not: "asking" } } },
      },
    })
  )
    return ours;
  const refused = ({ state, answer }: FirstAnswer) => state === "failed" && reasonOf(answer) === "way";
  for (const { id, wayId, endedAt } of answers.filter(refused)) {
    if (
      !endedAt ||
      (ours.has(id) && !(await firstAnswers(tx, { wayId })).some(other => other.runId !== runId && refused(other)))
    )
      continue;
    // A way that is gone was deleted with its account.
    await markWay(tx, wayId, { refusedAt: endedAt }, endedAt);
  }
  return ours;
}

/** What a list has when something on it still waits to be sent or to be known. */
const OPEN = { payouts: { some: { state: { in: ["ready", "sending"] } } } } satisfies Prisma.PayRunWhereInput;
/**
 * Ends a list once nothing on it waits, for whoever took the last one off it, and weighs what was refused. It is `done`, unless nothing on it was ever sent or some of it was refused for
 * what is likelier our mistake. Then it is `stopped`, so the month can have a new list and those people don't wait for the next one. One that was stopped
 * stays as it is, and only what was refused on it is weighed. `ours` is what `weigh()` answered just now.
 */
export async function endIfLast(tx: LedgerTx, id: string, now: Date, ours?: Set<string>) {
  const { state } = await tx.payRun.findUniqueOrThrow({ where: { id }, select: { state: true } });
  if (state === "approved" && (await tx.payRun.count({ where: { id, ...OPEN } }))) return;
  const { size: mistakes } = ours ?? (await weigh(tx, id, now));
  if (state !== "approved") return;
  const why = mistakes
    ? "Coinflow refused too many at once for it to be their banks"
    : (await tx.payout.count({ where: { runId: id, sentAt: { not: null } } }))
      ? null
      : "Nothing on it was sent";
  await tx.payRun.update({ where: { id }, data: { state: why ? "stopped" : "done", why, endedAt: now } });
}

/** Writes down a question about a payout, or its answer. Each is later than the one before it, so the last one is the last also when two servers' clocks differ. */
export async function noteCall(
  tx: LedgerTx,
  payoutId: string,
  what: "send" | "find" | "written",
  answer: string,
  now: Date,
) {
  const last = await tx.payoutCall.findFirst({ where: { payoutId }, orderBy: { at: "desc" }, select: { at: true } });
  await tx.payoutCall.create({
    data: { payoutId, what, answer, at: new Date(Math.max(now.getTime(), last ? last.at.getTime() + 1 : 0)) },
  });
}

/** Everything the provider was asked and answered about a payout, oldest first. */
export const callsOf = (tx: LedgerTx, payoutId: string) =>
  tx.payoutCall.findMany({
    where: { payoutId },
    orderBy: { at: "asc" },
    select: { what: true, answer: true, at: true },
  });

/**
 * Deletes the banks and wallets of someone who is going, but for one that a payout of theirs may still be sent to. That is none while a payout
 * is unknown and its key can't go again. The purge asks this, as it says yes and as it ends, before the account is `deleted`.
 */
export async function dropWaysOfLeaver(tx: LedgerTx, userId: string, now: Date): Promise<void> {
  const open = await tx.payout.findMany({
    where: { userId, state: { in: ["ready", "sending"] }, run: { state: { in: ["asked", "approved"] } } },
    select: { id: true, state: true, wayId: true },
  });
  const ways = await tx.payoutWay.findMany({
    where: { userId },
    select: { id: true, addedAt: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true },
  });
  const needed: string[] = [];
  for (const { id, state, wayId } of open) {
    const good = ways.some(way => way.id === wayId && !way.refusedAt && !unconfirmed(way));
    if (good && (state === "ready" || mayGoAgain(await callsOf(tx, id), now))) needed.push(wayId);
  }
  await tx.payoutWay.deleteMany({ where: { userId, id: { notIn: needed } } });
}

/** The same once their account is deleted, for whatever learns something about a payout of theirs. Nothing for anyone else, or for Ruken's own. */
export async function dropWays(tx: LedgerTx, userId: string | null, now: Date): Promise<void> {
  if (userId && (await tx.user.count({ where: { id: userId, status: "deleted" } })))
    await dropWaysOfLeaver(tx, userId, now);
}

/** Whose money a payout is, and where it goes back to when it doesn't arrive. */
const accountOf = (userId: string | null) => (userId ? (`maker:${userId}:payable` as const) : "platform:drawn");
/**
 * Moves a payout that was set aside, one drawn move after another, each with its entry. `turn` goes up when its money comes back, or
 * turns out to have gone after all, and ends the key of that entry. So one the provider changes its mind about twice is posted twice.
 * It is for someone who is leaving or gone too. The list ends with its last payout, unless `endsLater` leaves that to `endHour()`.
 */
export async function movePayout(
  tx: LedgerTx,
  { id, runId, userId, state: from, sentCents, turn: turns, providerId: number }: Payout,
  to: readonly Asked[],
  {
    providerId,
    reason,
    now,
    endsLater = false,
  }: { providerId: string | null; reason: string; now: Date; endsLater?: boolean },
) {
  if (!to.length || sentCents === null) return;
  const cents = BigInt(sentCents),
    owed = accountOf(userId),
    period = await openMonth(tx, monthOf(now.getTime()));
  const post = (key: string, lines: readonly LedgerLine[]) =>
    postEntry(tx, { key: `payout:${id}:${key}`, period, kind: "transfer", lines });
  let state: string = from,
    turn = turns;
  for (const next of to) {
    if (state === "sending")
      await post(next === "sent" ? "sent" : "refused", [
        ["payouts:sending", cents],
        [next === "sent" ? "coinflow:held" : owed, -cents],
      ]);
    else if (next === "sent")
      await post("arrived:" + ++turn, [
        [owed, cents],
        ["coinflow:held", -cents],
      ]);
    else if (next !== "paid")
      await post(next + ":" + ++turn, [
        ["coinflow:held", cents],
        [owed, -cents],
      ]);
    await tx.payout.update({
      where: { id },
      data: {
        state: next,
        turn,
        ...(next === "sent"
          ? { providerId: number ?? providerId, sentAt: now, paidAt: null, endedAt: null, reason: null }
          : next === "paid"
            ? { paidAt: now }
            : { reason, endedAt: now }),
      },
    });
    state = next;
  }
  if (from !== "sending") return;
  if (!endsLater) await endIfLast(tx, runId, now);
  await dropWays(tx, userId, now);
}

/** What the provider is asked to send, and where to. */
export interface ToSend {
  person: string;
  to: Way;
  cents: number;
}
const placeOf = (way: { token: string | null; address: string | null; network: string | null } | null): Way | null =>
  way?.token ? { bank: way.token } : way?.address && way.network ? { usdc: way.address, network: way.network } : null;

/**
 * Sets one payout's money aside and writes down that the provider is about to be asked. What comes back is what to send, and only one
 * run ever gets it. `waits`: it may not go now, as while nobody answers about an earlier one of theirs, and nothing was changed. `left_out`: this person can't be paid any more, or is owed nothing, and what
 * they are owed stays theirs. They get what they are still owed and never more than the list said.
 *
 * A cash-out goes whole or not at all. `asks`: the provider has to say first what it holds, and `heard` is its answer. `left_out` is also when less is ready by then, or the owner chose another place.
 * It `waits` for as long as `cashOutWaits()` says so.
 */
export const setAside = (
  id: string,
  clock: Clock = systemClock,
  heard?: HeldReady,
): Promise<ToSend | "waits" | "left_out" | "asks"> =>
  inLedger(async tx => {
    const { userId, wayId, state, cents: listed, run } = await holdPayout(tx, id),
      now = new Date(clock.epochMs());
    if (state !== "ready" || run.state !== "approved" || run.startsOn > today(clock) || (await isPaused(tx)))
      return "waits";
    const leaveOut = async (reason: string) => {
      await tx.payout.update({ where: { id }, data: { state: "left_out", reason, endedAt: now } });
      await endIfLast(tx, run.id, now);
      await dropWays(tx, userId, now);
      return "left_out" as const;
    };
    const start = async (person: string, to: Way, cents: number): Promise<ToSend> => {
      await postEntry(tx, {
        key: `payout:${id}:start`,
        period: await openMonth(tx, monthOf(now.getTime())),
        kind: "transfer",
        lines: [
          [accountOf(userId), BigInt(cents)],
          ["payouts:sending", -BigInt(cents)],
        ],
      });
      await tx.payout.update({ where: { id }, data: { state: "sending", sentCents: cents, sendingAt: now } });
      await noteCall(tx, id, "send", "asking", now);
      return { person, to, cents };
    };

    if (!userId) {
      if (!heard || now.getTime() - heard.heardAt.getTime() > HEARD_MS) return "asks";
      const stops = await cashOutStops(tx, { cents: listed, wayId }, BigInt(heard.readyCents)),
        to = await rukenWay(tx, wayId);
      return stops?.problem === "odd" || stops?.problem === "down"
        ? "waits"
        : stops || !to
          ? leaveOut(stops?.problem === "less" ? "less" : "no-way")
          : start(RUKEN, to, listed);
    }

    const [person] = await peopleOwed(tx, clock, userId);
    // A way that is gone was deleted with its account.
    const way = await tx.payoutWay.findFirst({
      where: { id: wayId, userId },
      select: {
        addedAt: true,
        refusedAt: true,
        confirmAskedAt: true,
        confirmedAt: true,
        token: true,
        address: true,
        network: true,
      },
    });
    const to = placeOf(way);
    const standing = person ? payState({ ...person, ways: way ? [way] : [] }, toMonth(run.period), "send") : "nothing";
    if (standing === "in-flight") return "waits";
    if (!person || !to || standing !== "ready") return leaveOut(standing === "ready" ? "no-way" : standing);
    return start(userId, to, person.owedCents < BigInt(listed) ? Number(person.owedCents) : listed);
  });

/** Where one goes that may be sent again, or null when it may go there no more. */
async function placeAgain(tx: LedgerTx, userId: string | null, wayId: string): Promise<Way | null> {
  if (!userId) return (await cashOutWaits(tx)) ? null : rukenWay(tx, wayId);
  const way = await tx.payoutWay.findFirst({
    where: { id: wayId, userId },
    select: { token: true, address: true, network: true, refusedAt: true, confirmAskedAt: true, confirmedAt: true },
  });
  return way && !way.refusedAt && !unconfirmed(way) ? placeOf(way) : null;
}

/**
 * Writes down that the provider is about to be asked again to send one it didn't find a moment ago, and answers what to send: the same
 * as before. Null when it may not go again: the list was stopped, payday is paused, the person has a hold, their bank or wallet was refused since or
 * staff asked whether it is theirs, the owner chose another place for Ruken's, or what was answered before says so.
 */
export const tryAgain = (id: string, clock: Clock = systemClock): Promise<ToSend | null> =>
  inLedger(async tx => {
    const { userId, wayId, state, sentCents, run } = await holdPayout(tx, id),
      now = new Date(clock.epochMs());
    if (sentCents === null || state !== "sending" || run.state !== "approved" || (await isPaused(tx))) return null;
    if (userId && (await tx.accountHold.count({ where: { userId, ...heldAt(now) } }))) return null;
    const to = notFound(await callsOf(tx, id), now).mayTry && (await placeAgain(tx, userId, wayId));
    if (!to) return null;
    await noteCall(tx, id, "send", "asking", now);
    return { person: userId ?? RUKEN, to, cents: sentCents };
  });

type Said = Awaited<ReturnType<Payouts["send"]>>;
const wordOf = (said: Said) =>
  "sent" in said
    ? "sent:" + said.sent
    : "refused" in said
      ? "refused:" + said.refused
      : "short" in said
        ? "short"
        : "seen" in said
          ? "seen"
          : "unsure";

/**
 * Writes down what the provider answered a send, and moves the payout only when that says for sure what became of the money. Otherwise it
 * stays as it is until a look finds out, and that is `kept`. Only a first call is believed when it says no: about a later one it says nothing of the calls before it.
 * The same answer a second time, as when it was kept and the connection broke right after, is what came of it the first time.
 * What a refusal says about the bank or the wallet, and that nothing is left on the list, is for `endHour()`, once it is known whether the provider refuses everyone.
 * On a list that was stopped meanwhile it is weighed here, as no hour comes back to that one.
 */
export const settlePayout = (id: string, said: Said, clock: Clock = systemClock): Promise<"sent" | "failed" | "kept"> =>
  inLedger(async tx => {
    const payout = await holdPayout(tx, id),
      { userId, state, providerId, reason, run } = payout,
      now = new Date(clock.epochMs());
    const calls = await tx.payoutCall.count({ where: { payoutId: id, what: "send", answer: "asking" } });
    // Kept whatever comes of it, also the provider's own number for a payout that has one already. One that settled it already is there.
    const word = wordOf(said),
      settled = state !== "sending";
    if (!settled || !(await tx.payoutCall.count({ where: { payoutId: id, what: "send", answer: word } })))
      await noteCall(tx, id, "send", word, now);
    if (settled && "sent" in said && said.sent === providerId) return "sent";
    if (state === "failed" && reason === ("refused" in said ? said.refused : "short" in said ? "short" : null))
      return "failed";
    if (settled || "unsure" in said) return "kept";
    // Whoever is gone needs no way any more once this one can't go again.
    if ("seen" in said || (!("sent" in said) && calls > 1)) {
      await dropWays(tx, userId, now);
      return "kept";
    }

    if ("sent" in said) {
      if (await tx.payout.count({ where: { providerId: said.sent } })) {
        alarm(`Payout ${id} came back with the number of another one`);
        return "kept";
      }
      await movePayout(tx, payout, ["sent"], { providerId: said.sent, reason: "", now });
      return "sent";
    }
    const runs = run.state === "approved";
    await movePayout(tx, payout, ["failed"], {
      providerId: null,
      reason: "refused" in said ? said.refused : "short",
      now,
      endsLater: runs,
    });
    if ("short" in said && runs) await endRun(tx, run, HELD_TOO_LITTLE, run.createdById, now);
    return "failed";
  });

/** The lists an hour has to look at: those these payouts are on, and each one with nothing left on it that a run which stopped half way didn't end. */
export const listsToEnd = async (sent: readonly string[]): Promise<string[]> =>
  (
    await prisma().payRun.findMany({
      where: { OR: [{ payouts: { some: { id: { in: [...sent] } } } }, { state: "approved", NOT: OPEN }] },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    })
  ).map(({ id }) => id);

/**
 * The lists that go on and have somebody who was refused. When an hour stops while someone is being asked, what it refused isn't weighed. The next hour
 * does that, so whoever was refused is told, whatever becomes of the other one.
 */
export const listsRefused = async (): Promise<string[]> =>
  (
    await prisma().payRun.findMany({
      where: { state: "approved", AND: [OPEN, { payouts: { some: { state: "failed" } } }] },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    })
  ).map(({ id }) => id);

/** Weighs what was refused on a list once an hour is over, and ends it if nothing is left on it. It answers the payouts that were refused for what is likelier our mistake. */
export const endHour = (runId: string, clock: Clock = systemClock): Promise<string[]> =>
  inLedger(async tx => {
    await tx.$queryRaw`SELECT "id" FROM "PayRun" WHERE "id" = ${runId} FOR UPDATE`;
    const now = new Date(clock.epochMs()),
      ours = await weigh(tx, runId, now);
    await endIfLast(tx, runId, now, ours);
    return [...ours];
  });
