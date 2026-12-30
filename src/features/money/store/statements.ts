import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import {
  asksUntil,
  addMonths,
  finalFrom,
  monthOf,
  paidNext,
  paydayOf,
  toMonth,
  type Day,
  type Month,
} from "../calendar.ts";
import { reasonHeld } from "../holds.ts";
import {
  sharePool,
  statementOf,
  studioTotals,
  type MoneyPage,
  type MonthFacts,
  type OwnPay,
  type SharesWaiting,
  type StatementDocument,
  type StatementPage,
  type StudioMoney,
  type StudioMonth,
  type Waits,
  type WayEnd,
} from "../month.ts";
import { payState, wayFor, type PayState } from "../pay-state.ts";
import { heldKey, personKey, type HeldAsk, type LineQuestion } from "../questions.ts";
import { rulesFor } from "../rules.ts";
import { bySize, type SharesOnMoney } from "../shares.ts";
import { payCreators } from "./creators.ts";
import { CUSTODIAN } from "./incoming.ts";
import { hashOf, postEntries, postEntry, type LedgerEntry, type LedgerLine, type LedgerTx } from "./ledger.ts";
import { fansSoFar, poolOf } from "./months.ts";
import { isPaused, payeesOf, type PersonOwed } from "./payday.ts";
import { namesOf, sharedWith, sharesOnMoney, splitsOf } from "./shares.ts";

// A month goes final: its pool is shared, each studio gets its statement, and each person is owed their part. All of it is kept, or none.
// Then what someone reads about it on Money: what they are owed and see of each studio, and never more than a word about anyone else.

/**
 * `open`: it hasn't closed. `earlier`: a month before it isn't final. `early`: its 10th hasn't come. `unchecked`: it wasn't checked in
 * the last 24 hours. `differs`: the newest check found something. `moved`: an entry went into it after that check.
 */
export type FinalProblem = "open" | "earlier" | "early" | "unchecked" | "differs" | "moved";
export class FinalRefused extends Error {
  override readonly name = "FinalRefused";
  // Written out, as in FixRefused, for the preview's seed.
  readonly problem: FinalProblem;
  constructor(problem: FinalProblem) {
    super(problem);
    this.problem = problem;
  }
}
/** A month's statements aren't what was shared out, or something is left of it. Nothing of it is kept, and a person has to look. */
export class MonthDoesNotAddUp extends Error {
  override readonly name = "MonthDoesNotAddUp";
}
/** A statement isn't the one that was written. `statement` is its id, when whoever read it knew that. */
export class StatementChanged extends Error {
  override readonly name = "StatementChanged";
  readonly statement: string | null;
  constructor(statement: string | null = null) {
    super(statement ?? "");
    this.statement = statement;
  }
}

const DAY_MS = 864e5;
const isFinal = async (tx: LedgerTx, month: Month) =>
  (await tx.ledgerPeriod.count({ where: { period: month, state: "final" } })) > 0;

/** Why a month can't go final now, or null, also when it is final already. For the one who asks, and again with the yes. Only under the ledger's lock. */
export async function finalProblem(tx: LedgerTx, month: Month, now: Date): Promise<FinalProblem | null> {
  if (await isFinal(tx, month)) return null;
  if (!(await tx.ledgerPeriod.count({ where: { period: month, state: "closed" } }))) return "open";
  if (await tx.ledgerPeriod.count({ where: { period: { lt: month }, state: { not: "final" } } })) return "earlier";
  if (chicagoDayOf(now.getTime()) < finalFrom(month)) return "early";
  const check = await tx.monthCheck.findFirst({
    where: { period: month },
    orderBy: { at: "desc" },
    select: { agrees: true, entries: true, at: true },
  });
  if (!check || now.getTime() - check.at.getTime() >= DAY_MS) return "unchecked";
  if (!check.agrees) return "differs";
  return (await tx.journalEntry.count({ where: { period: month } })) === check.entries ? null : "moved";
}

/** A statement as it was written. It throws `StatementChanged` when it isn't that any more. */
export function readStatement({
  id,
  document,
  totalsHash,
}: {
  id?: string;
  document: Prisma.JsonValue;
  totalsHash: string;
}): StatementDocument {
  if (hashOf(document) !== totalsHash) throw new StatementChanged(id);
  return document as unknown as StatementDocument;
}
/** The statements that aren't as they were written, by id: the same one can be read more than once. */
export type Changed = Map<string, StatementChanged>;
/** Reads each by itself, so one that isn't as it was written hides no other. That one goes in `changed`. */
export function readEach<Row extends { id: string } & Parameters<typeof readStatement>[0]>(
  rows: readonly Row[],
  changed: Changed,
) {
  return rows.flatMap(row => {
    try {
      return [{ id: row.id, ...readStatement(row) }];
    } catch (cause) {
      if (!(cause instanceof StatementChanged)) throw cause;
      changed.set(row.id, cause);
      return [];
    }
  });
}
/** Everyone a statement names, also when it isn't as it was written: that keeps nobody from being told whose money it is. */
export const namedIn = (document: Prisma.JsonValue) =>
  ((document as unknown as Partial<StatementDocument> | null)?.people ?? []).map(({ userId }) => userId);

/** What a final month came to: how many studios have a statement, and what all of them add up to. */
async function sharedOut(tx: LedgerTx, month: Month) {
  const statements = (
    await tx.statement.findMany({ where: { period: month }, select: { document: true, totalsHash: true } })
  ).map(readStatement);
  return { studios: statements.length, cents: statements.reduce((all, { cents }) => all + cents, 0) };
}

/**
 * Makes a month final. It belongs in the transaction of the second yes, under the ledger's lock, which is taken before the ask's row,
 * and that ask writes the record's line. It throws `FinalRefused` when it can't be done any more, and then no yes is kept either. A
 * month that is final already answers the same again.
 */
export async function makeFinal(tx: LedgerTx, month: Month, now: Date): Promise<{ studios: number; cents: number }> {
  if (await isFinal(tx, month)) return sharedOut(tx, month);
  const problem = await finalProblem(tx, month, now);
  if (problem) throw new FinalRefused(problem);

  const { leftOut, ...shared } = await shareMonth(tx, month, now);
  const studios = studioTotals(await factsOf(tx, month, shared));
  await shareOutStudios(tx, month, await payCreators(tx, month, studios, leftOut, now));

  const accounts = [`studios:${month}`, `pool:premium:${month}`];
  const left = await tx.journalLine.groupBy({
    by: ["account"],
    where: { account: { in: accounts } },
    _sum: { amount: true },
  });
  const out = await tx.journalLine.aggregate({
    where: { account: accounts[0]!, entry: { idempotencyKey: { startsWith: `release:${month}:` } } },
    _sum: { amount: true },
  });
  // Check each creator separately. One person's missing credit must not cancel another person's missing debit.
  const mismatch = await tx.$queryRaw<unknown[]>`
    WITH posted AS (
      SELECT l."makerUserId" AS who, -sum(l.amount) AS cents FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e.id
      WHERE e.period = ${month} AND e."idempotencyKey" LIKE ${`creators:${month}:%`} AND l."makerUserId" IS NOT NULL
      GROUP BY l."makerUserId"
    ), written AS (
      SELECT "creatorUserId" AS who, (document->>'cents')::bigint AS cents FROM "CreatorStatement" WHERE period = ${month}
    )
    SELECT 1 FROM posted FULL JOIN written USING (who)
    WHERE coalesce(posted.cents, 0) <> coalesce(written.cents, 0) LIMIT 1`;
  const all = await sharedOut(tx, month);
  if (mismatch.length || left.some(({ _sum }) => _sum.amount) || Number(out._sum.amount ?? 0n) !== all.cents)
    throw new MonthDoesNotAddUp(month);
  // The last thing, because the database takes no more entries for it from here on.
  await tx.ledgerPeriod.update({ where: { period: month }, data: { state: "final", finalAt: now } });
  return all;
}

/** Shares the pool, and writes down who got what: the fans' parts, each game with its maker as they are now, and what the next month's pool gets. */
async function shareMonth(tx: LedgerTx, month: Month, now: Date) {
  const pool = await poolOf(tx, month),
    { fans, games, carryCents } = sharePool(pool);
  const rows = await tx.game.findMany({
    where: { id: { in: games.map(({ gameId }) => gameId) } },
    select: { id: true, makerUserId: true },
  });
  const makerOf = new Map(rows.map(({ id, makerUserId }) => [id, makerUserId])),
    made = games.map(game => ({ ...game, makerUserId: makerOf.get(game.gameId)! }));
  await tx.studioLine.createMany({
    data: fans.map(({ paymentId, makerUserId, cents }) => ({
      makerUserId,
      period: month,
      kind: "fan" as const,
      refId: paymentId,
      cents: Number(cents),
      at: now,
    })),
  });
  await tx.poolRun.create({
    data: {
      period: month,
      poolCents: pool.poolCents,
      carryCents,
      members: new Set(pool.payments.map(({ userId }) => userId)).size,
      inputsHash: hashOf(pool),
      sharedAt: now,
    },
  });
  await tx.poolShare.createMany({
    data: made.map(({ gameId, makerUserId, weight, cents, seconds }) => ({
      period: month,
      kind: "play" as const,
      makerUserId,
      gameId,
      weight,
      amountCents: cents,
      seconds,
    })),
  });

  const account = `pool:premium:${month}` as const,
    shared = pool.poolCents - carryCents;
  await postEntry(tx, {
    key: `pool:${month}`,
    period: month,
    kind: "pool_share",
    lines: [
      [account, shared],
      [`studios:${month}`, -shared],
    ],
  });
  await postEntry(tx, {
    key: `carry:${month}`,
    period: month,
    kind: "pool_carry",
    lines: [
      [account, carryCents],
      [`pool:premium:${addMonths(month, 1)}`, -carryCents],
    ],
  });
  return { pool: made, fans, leftOut: pool.leftOut };
}

/** A month's sales and its other lines, by the month they were posted in. */
async function factsOf(tx: LedgerTx, month: Month, shared: Pick<MonthFacts, "pool" | "fans">): Promise<MonthFacts> {
  const sales = await tx.moneyIn.findMany({ where: { kind: "extra", period: month } });
  const lines = await tx.studioLine.findMany({ where: { period: month } });
  return {
    ...shared,
    sales: sales.map(({ makerUserId, gameId, cents, taxCents, feeCents, rukenCents, rules }) => ({
      makerUserId: makerUserId!,
      gameId: gameId!,
      cents: BigInt(cents),
      taxCents: BigInt(taxCents),
      feeCents: BigInt(feeCents),
      rukenCents: BigInt(rukenCents),
      rules,
    })),
    others: lines.flatMap(({ makerUserId, kind, refId, cents, gameId, says, aboutPeriod }) => {
      if (kind === "fan") return [];
      const line = { makerUserId, refId, cents: BigInt(cents), ...(gameId && { gameId }), ...(says && { says }) };
      return [kind === "fix" ? { ...line, kind, aboutPeriod: toMonth(aboutPeriod!) } : { ...line, kind }];
    }),
  };
}

/** Writes each studio's statement, and owes each person their part of it. A maker who is gone and is owed nothing has none: what they sold since is Ruken's. */
async function shareOutStudios(tx: LedgerTx, month: Month, studios: readonly StudioMonth[]) {
  const makers = studios.map(({ makerUserId }) => makerUserId),
    splits = await splitsOf(makers, tx);
  const gone = new Set(
    (await tx.user.findMany({ where: { id: { in: makers }, status: "deleted" }, select: { id: true } })).map(
      ({ id }) => id,
    ),
  ).add(CUSTODIAN);
  const statements = studios
    .map(studio => statementOf(studio, month, splits(studio.makerUserId, month)))
    .filter(({ makerUserId, cents }) => cents || !gone.has(makerUserId));
  await tx.statement.createMany({
    data: statements.map(document => ({
      makerUserId: document.makerUserId,
      period: month,
      document: document as unknown as Prisma.InputJsonObject,
      totalsHash: hashOf(document),
    })),
  });
  await postEntries(
    tx,
    statements.map(({ makerUserId, cents, people }): LedgerEntry => ({
      key: `release:${month}:${makerUserId}`,
      period: month,
      kind: "release",
      lines: [
        [`studios:${month}`, BigInt(cents)],
        ...people.map((person): LedgerLine => [`maker:${person.userId}:payable`, -BigInt(person.cents)]),
      ],
    })),
  );
}

/** What a day can be promised by: the month that is paid next, its list when there is one, whether payday is paused, the oldest month whose
 * statement is late, and the month whose payday is over while no later month is final: its list, and whether every list it had was stopped. */
interface Payday {
  month: Month;
  listId: string | null;
  paused: boolean;
  late: Month | null;
  over: { month: Month; listId: string | null; stopped: boolean } | null;
}
async function paydayNow(clock: Clock): Promise<Payday> {
  const db = prisma(),
    now = clock.epochMs(),
    month = paidNext(now),
    before = addMonths(monthOf(now), -1);
  const due = chicagoDayOf(now) > finalFrom(before) ? before : addMonths(before, -1);
  const late = await db.ledgerPeriod.findFirst({
    where: { period: { lte: due }, state: { not: "final" } },
    orderBy: { period: "asc" },
    select: { period: true },
  });
  const past = addMonths(month, -1),
    both = { in: [past, month] },
    final = (await db.ledgerPeriod.findMany({ where: { period: both, state: "final" }, select: { period: true } })).map(
      ({ period }) => period,
    );
  const lists = await db.payRun.findMany({
    where: { kind: "makers", period: both },
    select: { id: true, period: true, state: true },
  });
  const listOf = (of: Month) => lists.find(({ period, state }) => period === of && state !== "stopped")?.id ?? null,
    listId = listOf(past);
  // Once the next month is final its payday pays what this one didn't.
  const over =
    final.join() === past
      ? { month: past, listId, stopped: !listId && lists.some(({ period }) => period === past) }
      : null;
  return { month, listId: listOf(month), paused: await isPaused(db), late: late && toMonth(late.period), over };
}

/**
 * The month whose payday pays someone, or null when no day can be promised: something is in the way of their pay, payday is paused, or a
 * statement is late, and no later month can go final before that one. Once a payday has its list, whoever isn't on it is paid on the next one.
 * `overdue`: a payday that is over should have paid them. It can still go out any day, so none is named, unless it was stopped: then the next one is.
 */
async function paidWith(
  userId: string,
  one: PersonOwed,
  { month, listId, paused, late, over }: Payday,
): Promise<{ pays: Month | null; overdue: boolean }> {
  if (paused || late || payState(one, month) !== "ready") return { pays: null, overdue: false };
  const waitsOn = async (runId: string | null) =>
    !runId || (await prisma().payout.count({ where: { runId, userId, state: "ready" } })) > 0;
  const overdue = !!over && payState(one, over.month) === "ready" && (await waitsOn(over.listId));
  if (overdue && !over.stopped) return { pays: null, overdue };
  return { pays: (await waitsOn(listId)) ? month : addMonths(month, 1), overdue };
}

/** Someone's next pay, in cents, its day, and the bank or wallet it goes to, as things are now. Null when no day can be promised. */
export async function nextPay(
  userId: string,
  clock: Clock = systemClock,
): Promise<{ cents: number; on: Day; way: WayEnd } | null> {
  const one = (await payeesOf([userId], clock)).get(userId),
    month = one && (await paidWith(userId, one, await paydayNow(clock))).pays;
  if (!one || !month) return null;
  const { kind, last4 } = wayFor(one.ways, month)!;
  return { cents: Number(one.owedCents), on: paydayOf(month), way: { kind, last4 } };
}

/** The states someone has to wait in until something is put right. Money that only isn't due yet doesn't wait for anything. */
const STUCK: readonly PayState[] = [
  "suspended",
  "in-flight",
  "under-18",
  "no-way",
  "bank-no",
  "confirm",
  "checking",
  "check-no",
  "tax",
  "pay-no",
];
/** All that anyone else is told of what is in the way of someone's pay: one of two words, and only while they are owed something. */
function waitsOf(one: PersonOwed | undefined, month: Month): Waits {
  const state = one && one.owedCents > 0n ? payState(one, month) : "nothing";
  return state === "no-way" ? "no-way" : STUCK.includes(state) ? "waits" : null;
}

/**
 * What is in the way of the pay of each of the others in a studio, whose lines `ids` are. Nothing is said of someone who left, or of someone
 * who is only asked: they have no part yet.
 */
const waitsIn = (
  ids: readonly string[],
  { people }: SharesOnMoney["studios"][number],
  userId: string,
  payees: ReadonlyMap<string, PersonOwed>,
  month: Month,
): Waits[] =>
  ids.map((one, at) => {
    const person = people[at];
    return one === userId || !person?.name || (!person.percent && !person.next)
      ? null
      : waitsOf(payees.get(one), month);
  });

/** Who shares each studio's money, and why the others' shares wait. `on` and `open` are as in `moneyPage`: while nobody can be paid, nothing waits. */
export async function sharesWaiting(
  userId: string,
  { on, open }: { on: boolean; open: boolean },
  clock: Clock = systemClock,
): Promise<SharesWaiting> {
  const { asks, studios, whose } = await sharesOnMoney(userId, open, clock),
    payees = on ? await payeesOf([...new Set(whose.flatMap(({ ids }) => ids))], clock) : null;
  return {
    asks,
    studios: studios.map((studio, at) => ({
      ...studio,
      waits: payees ? waitsIn(whose[at]!.ids, studio, userId, payees, paidNext(clock.epochMs())) : [],
    })),
  };
}

/** The statements someone may read: their own studio's, and any that shared something out to them. For one that is known already. For all of them ask `statementsFor`, which an index answers. */
export const readableBy = (userId: string) =>
  ({
    OR: [{ makerUserId: userId }, { document: { path: ["people"], array_contains: [{ userId }] } }],
  }) satisfies Prisma.StatementWhereInput;
/** All of those, with the studio and the day each was final. `Statement_document_idx` answers this and no other way of asking, so nothing here reads a document. */
export const statementsFor = (userId: string) => prisma().$queryRaw<
  { id: string; makerUserId: string; finalAt: Date | null }[]
>`
  SELECT s."id", s."makerUserId", p."finalAt" FROM "Statement" s JOIN "LedgerPeriod" p ON p."period" = s."period"
  WHERE s."makerUserId" = ${userId} OR s."document" @> ${JSON.stringify({ people: [{ userId }] })}::jsonb`;
/** What a page that also counts the news has read already, so it is read once. */
export interface HomeReads {
  shared: ReturnType<typeof sharedWith>;
  written: Promise<Awaited<ReturnType<typeof statementsFor>>>;
}
export const homeReads = (userId: string, on: boolean, clock: Clock): HomeReads => ({
  shared: sharedWith(userId, clock),
  written: on ? statementsFor(userId) : Promise.resolve([]),
});

/** The other studios whose money someone shared in a month that isn't final yet. They may share it no more, and what they earned then is still to come. */
async function sharedBefore(userId: string, clock: Clock): Promise<string[]> {
  const db = prisma(),
    ever = await db.splitVersion.findMany({
      where: { studioUserId: { not: userId }, shares: { some: { userId } } },
      distinct: ["studioUserId"],
      select: { studioUserId: true },
    });
  if (!ever.length) return [];
  const makers = ever.map(({ studioUserId }) => studioUserId),
    splits = await splitsOf(makers);
  const months = await db.ledgerPeriod.findMany({
    where: { state: { not: "final" }, period: { lt: monthOf(clock.epochMs()) } },
    select: { period: true },
  });
  return makers.filter(maker =>
    months.some(({ period }) => splits(maker, toMonth(period)).some(share => share.userId === userId)),
  );
}

/** Whose money someone may see, their own studio first, and the open asks that name them. While money is off nothing is read of what V1 left: `on` is `moneyOn(root)`. */
async function studiosFor(userId: string, on: boolean, clock: Clock, reads: HomeReads = homeReads(userId, on, clock)) {
  const db = prisma();
  const [{ studios, asks }, games, before, written] = await Promise.all([
    reads.shared,
    db.game.count({ where: { makerUserId: userId, state: { not: "thrown_away" } } }),
    on ? sharedBefore(userId, clock) : [],
    reads.written,
  ]);
  const makers = new Set([
    ...(games ? [userId] : []),
    ...studios,
    ...before,
    ...written.map(({ makerUserId }) => makerUserId),
  ]);
  return {
    asks,
    makers: [...makers].sort((a, b) => Number(b === userId) - Number(a === userId)),
    hasStatement: written.length > 0,
  };
}

/**
 * What each studio's extras and fans made in every month that isn't final, the newest first, for someone who shares that month. This
 * month is in it at 0 too. The pool isn't: before the month is shared it would be a guess.
 */
async function soFarOf(
  makers: readonly string[],
  viewerId: string,
  splits: Awaited<ReturnType<typeof splitsOf>>,
  clock: Clock,
) {
  const db = prisma(),
    today = chicagoDayOf(clock.epochMs()),
    month = monthOf(clock.epochMs()),
    sums = new Map<string, bigint>();
  const add = (maker: string, of: string, cents: bigint) =>
    sums.set(`${maker} ${of}`, (sums.get(`${maker} ${of}`) ?? 0n) + cents);
  const periods = await db.ledgerPeriod.findMany({
    where: { state: { not: "final" }, period: { lt: month } },
    orderBy: { period: "desc" },
    select: { period: true },
  });
  const months = [month, ...periods.map(({ period }) => toMonth(period))],
    those = { makerUserId: { in: [...makers] }, period: { in: months } };
  for (const { makerUserId, period, _sum } of await db.moneyIn.groupBy({
    by: ["makerUserId", "period"],
    where: { ...those, kind: "extra" },
    _sum: { makersCents: true },
  }))
    add(makerUserId!, period, BigInt(_sum.makersCents ?? 0));
  for (const { makerUserId, period, _sum } of await db.studioLine.groupBy({
    by: ["makerUserId", "period"],
    where: those,
    _sum: { cents: true },
  }))
    add(makerUserId, period, BigInt(_sum.cents ?? 0));
  for (const of of months) for (const [maker, cents] of await fansSoFar(db, of, makers)) add(maker, of, cents);
  return (maker: string): StudioMoney["open"] =>
    months
      .filter(
        of =>
          (of === month || sums.has(`${maker} ${of}`)) &&
          (maker === viewerId || splits(maker, of).some(({ userId }) => userId === viewerId)),
      )
      .map(of => ({
        month: of,
        cents: Number(sums.get(`${maker} ${of}`) ?? 0n),
        final: finalFrom(of) >= today ? finalFrom(of) : null,
      }));
}

/** Whether Money opens for someone once anybody can be paid, for the pages that lead back to it. */
export async function moneyOpens(userId: string, clock: Clock = systemClock): Promise<boolean> {
  const { asks, makers } = await studiosFor(userId, true, clock);
  return asks.length + makers.length > 0;
}
/** The line about Money on the Studio's home, or null for someone Money doesn't open for. `on` is `moneyOn(root)`. */
export async function moneyRow(
  userId: string,
  on: boolean,
  clock: Clock = systemClock,
  reads?: HomeReads,
): Promise<{ asked: boolean; soFar: { month: Month; cents: number } | null } | null> {
  const {
      asks,
      makers: [first],
      hasStatement,
    } = await studiosFor(userId, on, clock, reads),
    asked = asks.some(({ answer }) => answer === null);
  if (!first) return asks.length ? { asked, soFar: null } : null;
  const now = (await soFarOf([first], userId, await splitsOf([first]), clock))(first).find(
    ({ month }) => month === monthOf(clock.epochMs()),
  );
  return { asked, soFar: now && (now.cents || hasStatement) ? { month: now.month, cents: now.cents } : null };
}

/** Every state of a payout that was sent, whatever became of it. */
const WENT = ["sending", "sent", "paid", "failed", "returned"] as const;
/** Every payout someone was sent, the newest first. */
export const statementPayouts = (userId: string) =>
  prisma().payout.findMany({
    where: { userId, run: { kind: "makers" }, state: { in: [...WENT] } },
    orderBy: [{ run: { period: "desc" } }, { createdAt: "desc" }],
    select: {
      state: true,
      reason: true,
      cents: true,
      sentCents: true,
      wayId: true,
      paidAt: true,
      sendingAt: true,
      endedAt: true,
      createdAt: true,
      run: { select: { period: true } },
    },
  });
/** Their parts of what a person looks at, or looked at and ended, the oldest first. */
const heldFor = (userId: string) =>
  prisma().moneyHoldPart.findMany({
    where: { userId, cents: { gt: 0 } },
    orderBy: { hold: { at: "asc" } },
    select: {
      cents: true,
      hold: {
        select: {
          id: true,
          says: true,
          state: true,
          studioUserId: true,
          creator: { select: { holdId: true } },
          period: true,
          at: true,
          endedAt: true,
        },
      },
    },
  });
type HeldPart = Awaited<ReturnType<typeof heldFor>>[number];
const sumOf = (parts: readonly { cents: number }[]) => parts.reduce((all, { cents }) => all + cents, 0);
/** A payout as a month asks about it. */
interface Went {
  state: string;
  createdAt: Date;
  sendingAt: Date | null;
  endedAt: Date | null;
  run: { period: string };
}
/** Whether a payout can't have what a hold let go: it was listed or sent while that was held, or before it was let go. */
const without = ({ createdAt, sendingAt }: Went, { at, endedAt }: Pick<HeldPart["hold"], "at" | "endedAt">) =>
  !endedAt || (sendingAt ?? createdAt) < endedAt || (createdAt >= at && createdAt < endedAt);
/**
 * The payout that paid someone's money of a month, or what a hold let go of it, of all that were ever sent to them. The first one listed after the month was final has all
 * they were owed of it, so a later one pays nothing of it while that one is still on its way. When that one came back, only one listed since then has that money.
 */
export function paidWithin<One extends Went>(
  payouts: readonly One[],
  month: Month,
  letGo?: Pick<HeldPart["hold"], "at" | "endedAt">,
): One | undefined {
  let back: Date | null = null;
  for (const one of payouts.toSorted((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    if (one.run.period < month || (back && one.createdAt < back) || (letGo && without(one, letGo))) continue;
    if (one.state !== "failed" && one.state !== "returned") return one.state === "paid" ? one : undefined;
    back = one.endedAt;
  }
  return undefined;
}
/**
 * What became of the `mine` cents a studio's month gave someone. `waits`: it is held, or it was let go and no pay has brought it yet. `fake`: it went back to the pool.
 * `paid`: the pay that brought the rest, if one did. When all of that was held once, it is the pay after the last of it was let go, and not one before.
 */
function partsOf<One extends Went>(
  mine: number,
  parts: readonly HeldPart[],
  payouts: readonly One[],
  maker: string,
  month: Month,
) {
  const its = parts.filter(({ hold }) => !hold.creator && hold.studioUserId === maker && hold.period === month),
    letGo = its.filter(({ hold }) => hold.state === "paid" && paidWithin(payouts, month, hold));
  const fake = sumOf(its.filter(({ hold }) => hold.state === "fake")),
    waits = sumOf(its.filter(part => part.hold.state !== "fake" && !letGo.includes(part))),
    rest = mine - waits - fake;
  // A month whose whole part is held or went back was paid by nothing, whatever they were paid after it.
  return {
    waits,
    fake,
    paid: rest > 0 ? paidWithin(payouts, month, sumOf(letGo) < rest ? undefined : letGo.at(-1)?.hold) : undefined,
  };
}
/** For how many days Money says that some of theirs went back to the pool. The statement always says it. */
const FAKE_SHOWN = 90;
/** Someone's own questions about a statement, the oldest first. */
const askedBy = (userId: string) =>
  ({
    where: { userId },
    orderBy: [{ askedAt: "asc" }, { id: "asc" }],
    select: { lineKey: true, says: true, answer: true, answeredAt: true },
  }) satisfies Prisma.Statement$questionsArgs;
export const asRead = ({
  lineKey,
  says,
  answer,
  answeredAt,
}: {
  lineKey: string;
  says: string;
  answer: string | null;
  answeredAt: Date | null;
}): LineQuestion => ({ line: lineKey, says, answer, answeredOn: answeredAt && chicagoDayOf(answeredAt.getTime()) });
export const stillAsks = (finalAt: Date | null, clock: Clock) =>
  !!finalAt && chicagoDayOf(clock.epochMs()) <= asksUntil(chicagoDayOf(finalAt.getTime()));
/** What someone may ask, and asked, about each of their parts that are held, by the hold. One whose month has no statement yet isn't there. */
async function asksOfHeld(
  userId: string,
  parts: Awaited<ReturnType<typeof heldFor>>,
  clock: Clock,
): Promise<Map<string, HeldAsk>> {
  const holds = parts.flatMap(({ hold }) => (!hold.creator && hold.state === "held" ? hold : []));
  const rows = holds.length
    ? await prisma().statement.findMany({
        where: {
          AND: [
            readableBy(userId),
            { OR: holds.map(({ studioUserId, period }) => ({ makerUserId: studioUserId, period })) },
          ],
        },
        select: {
          id: true,
          makerUserId: true,
          period: true,
          ledgerPeriod: { select: { finalAt: true } },
          questions: askedBy(userId),
        },
      })
    : [];
  return new Map(
    holds.flatMap(({ id, studioUserId, period }) =>
      rows
        .filter(row => row.makerUserId === studioUserId && row.period === period)
        .map(
          row =>
            [
              id,
              {
                statement: row.id,
                mayAsk: stillAsks(row.ledgerPeriod.finalAt, clock),
                questions: row.questions.filter(({ lineKey }) => lineKey === heldKey(id)).map(asRead),
              },
            ] as const,
        ),
    ),
  );
}
const wayEnd = (id: string) => prisma().payoutWay.findUnique({ where: { id }, select: { kind: true, last4: true } });

async function ownPay(
  userId: string,
  one: PersonOwed,
  payouts: Awaited<ReturnType<typeof statementPayouts>>,
  held: Awaited<ReturnType<typeof heldFor>>,
  payday: Payday,
  clock: Clock,
): Promise<OwnPay> {
  const { month } = payday,
    { pays, overdue } = await paidWith(userId, one, payday),
    today = chicagoDayOf(clock.epochMs());
  const state = payState(one, month),
    { ways, owedCents, under18 } = one,
    end = (way?: WayEnd | null) => (way ? { kind: way.kind, last4: way.last4 } : null);
  const last =
    owedCents === 0n
      ? payouts.find(({ state }) => state === "sending" || state === "sent" || state === "paid")
      : undefined;
  // Nobody knows yet whether one that is `sending` went, so it has no day.
  const sentFor = last?.state === "sent" ? paydayOf(toMonth(last.run.period)) : null,
    refusedAt = ways[0]?.refusedAt;
  const no = payouts.find(
    ({ state, reason }) => (state === "failed" || state === "returned") && (reason === "bank" || reason === "wallet"),
  );
  return {
    state,
    cents: Number(owedCents),
    way: end(state === "ready" ? wayFor(ways, pays ?? month) : ways[0]),
    coming: pays ? paydayOf(pays) : null,
    overdue,
    days: under18
      ? null
      : { next: paydayOf(month), after: payday.paused || payday.late ? null : paydayOf(addMonths(month, 1)) },
    last: last
      ? {
          cents: last.sentCents ?? last.cents,
          arrived: !!last.paidAt,
          on: last.paidAt ? chicagoDayOf(last.paidAt.getTime()) : sentFor && sentFor >= today ? sentFor : null,
          way: await wayEnd(last.wayId),
        }
      : null,
    refusedOn: refusedAt ? (no ? paydayOf(toMonth(no.run.period)) : chicagoDayOf(refusedAt.getTime())) : null,
    onlyWay: ways.length === 1,
    unchecked: one.check === "none",
    fixTax: one.tax === "fix",
    taxDone: one.tax === "done",
    held: held
      .filter(({ hold }) => hold.state === "held")
      .map(({ cents, hold: { id, says, creator } }) => ({
        id,
        ...(creator && { creator: true as const }),
        says: reasonHeld(says),
        cents,
      })),
    fake: held
      .filter(
        ({ hold }) =>
          hold.state === "fake" && hold.endedAt && clock.epochMs() - hold.endedAt.getTime() < FAKE_SHOWN * 86_400_000,
      )
      .map(({ cents, hold: { id, period, creator } }) => ({
        id,
        cents,
        ...(creator && { creator: true as const }),
        month: toMonth(period),
      })),
  };
}

/**
 * Everything Money shows someone, or null when it doesn't open for them. Someone only an ask names gets that ask and no amount. `on` is
 * `moneyOn(root)`, whether anyone can be paid, and `open` is `sharesOpen(root)`. While nobody can be paid only the shares are read: a statement
 * or a balance that is there then is V1's, and says nothing about anyone's pay.
 */
export async function moneyPage(
  userId: string,
  { on, open: mayAsk, invited = false }: { on: boolean; open: boolean; invited?: boolean },
  clock: Clock = systemClock,
): Promise<MoneyPage | null> {
  const db = prisma(),
    now = clock.epochMs(),
    month = monthOf(now),
    pays = paidNext(now),
    year = month.slice(0, 5);
  const { asks, studios: shared, whose } = await sharesOnMoney(userId, mayAsk, clock),
    sharesOf = new Map(whose.map(({ id, ids }, at) => [id, { ids, shares: shared[at]! }]));
  const rows = !on
    ? []
    : await db.statement.findMany({
        where: { id: { in: (await statementsFor(userId)).map(({ id }) => id) } },
        orderBy: { period: "desc" },
        select: { id: true, makerUserId: true, document: true, totalsHash: true },
      });
  // Only one that isn't as it was written is missing. Its studio is still here, and says no sum of the year it is in.
  const changed: Changed = new Map(),
    written = Map.groupBy(readEach(rows, changed), ({ makerUserId }) => makerUserId);
  const makers = [
    ...new Set([
      ...sharesOf.keys(),
      ...(on ? await sharedBefore(userId, clock) : []),
      ...rows.map(({ makerUserId }) => makerUserId),
    ]),
  ].sort((a, b) => Number(b === userId) - Number(a === userId));
  const page = {
    asks,
    studios: [],
    pay: null,
    under18: false,
    leastCents: Number(rulesFor(month).leastCents),
    paused: false,
    late: null,
    missing: [...changed.keys()],
  };
  if (!makers.length) return asks.length || invited ? page : null;
  // Someone only in next month's shares can answer the question today, before they have any money to read.
  if (
    invited &&
    !rows.length &&
    makers.every(id => id !== userId && !sharesOf.get(id)?.shares.people.some(person => person.you && person.percent))
  )
    return page;

  const splits = await splitsOf(makers),
    open = await soFarOf(makers, userId, splits, clock),
    payouts = on ? await statementPayouts(userId) : [];
  const inYear = await db.statement.groupBy({
    by: ["makerUserId"],
    where: { makerUserId: { in: makers }, period: { startsWith: year } },
    _count: { _all: true },
  });
  const payees = await payeesOf([...new Set([userId, ...(on ? whose.flatMap(({ ids }) => ids) : [])])], clock),
    names = await namesOf(makers);
  const me = { ...payees.get(userId)!, off: !on, ...(!on && { owedCents: 0n }) },
    stuck = waitsOf(me, pays) !== null,
    held = on ? await heldFor(userId) : [],
    payday = await paydayNow(clock);

  const studios = makers.map((id): StudioMoney => {
    const statements = written.get(id) ?? [],
      seen = sharesOf.get(id),
      shares = seen?.shares ?? null,
      these = statements.filter(one => one.month.startsWith(year));
    return {
      name: names.get(id) ?? null,
      yours: id === userId,
      open: open(id),
      shares,
      waits: seen ? waitsIn(seen.ids, seen.shares, userId, payees, pays) : [],
      // Someone who came later in the year doesn't see what the studio made before that, and so not the sum either.
      year:
        these[0] && these.length === inYear.find(({ makerUserId }) => makerUserId === id)?._count._all
          ? { cents: these.reduce((all, { cents }) => all + cents, 0), upTo: these[0].month }
          : null,
      statements: statements.map(one => {
        const mine = one.people.find(person => person.userId === userId)?.cents ?? 0,
          { waits, fake, paid } = partsOf(mine, held, payouts, id, one.month);
        // Nothing with a part that is held, or that went back, reads as paid.
        const sent = waits || fake ? undefined : paid;
        return {
          id: one.id,
          month: one.month,
          cents: one.cents,
          mine: sent ? "paid" : fake && !waits ? "fake" : mine > 0 && stuck ? "waits" : waits ? "part" : "final",
          paidOn: sent?.paidAt ? chicagoDayOf(sent.paidAt.getTime()) : null,
        };
      }),
    };
  });
  const heldAsks = await asksOfHeld(userId, held, clock),
    own = await ownPay(userId, me, payouts, held, payday, clock);
  const pay = {
      ...own,
      held: own.held.map(one => ({ ...one, ...(heldAsks.has(one.id) && { ask: heldAsks.get(one.id)! }) })),
    },
    theirs = studios
      .flatMap(studio => studio.open)
      .filter(one => one.final === null)
      .map(one => one.month)
      .sort()[0];
  // A month they made nothing in is why their pay waits too.
  const late = theirs ?? (pay.state === "ready" || pay.state === "next-time" ? payday.late : null);
  return { ...page, studios, pay, under18: me.under18, paused: on && payday.paused, late: on ? late : null };
}

/** The lines of each statement, with the name of each one's game and what Ruken kept of its sales. It asks the database twice, however many statements there are. */
export async function linesOf(statements: readonly StatementDocument[]): Promise<StatementPage["lines"][]> {
  if (!statements.length) return [];
  const db = prisma(),
    used = await db.moneyIn.groupBy({
      by: ["makerUserId", "period", "gameId", "rules"],
      where: { kind: "extra", OR: statements.map(({ makerUserId, month }) => ({ makerUserId, period: month })) },
      orderBy: { rules: "asc" },
    });
  const ids = [...new Set(statements.flatMap(({ lines }) => lines.flatMap(({ gameId }) => gameId ?? [])))],
    games = new Map(
      (await db.game.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map(game => [
        game.id,
        game.name,
      ]),
    );
  return statements.map(({ month, makerUserId, lines, rates }) => {
    const sold = used.filter(one => one.makerUserId === makerUserId && one.period === month);
    const percentsOf = (game?: string) => [
      ...new Set(
        sold
          .filter(({ gameId }) => gameId === game)
          .flatMap(({ rules }) =>
            rates.filter(({ number }) => number === rules).map(({ extraPercent }) => 100 - extraPercent),
          ),
      ),
    ];
    return lines.map(line => ({
      ...line,
      ...(line.gameId && games.has(line.gameId) && { game: games.get(line.gameId)! }),
      ...(line.key.startsWith("ruken:") && { percents: percentsOf(line.gameId) }),
    }));
  });
}

/** One statement, for its maker and everyone it shared something out to. Null for anyone else, as if there were none. */
export async function statementPage(
  id: string,
  userId: string,
  clock: Clock = systemClock,
  showPool = false,
): Promise<StatementPage | null> {
  const db = prisma(),
    pays = paidNext(clock.epochMs());
  const row = await db.statement.findFirst({
    where: { id, ...readableBy(userId) },
    select: {
      id: true,
      document: true,
      totalsHash: true,
      ledgerPeriod: { select: { finalAt: true } },
      questions: askedBy(userId),
    },
  });
  if (!row) return null;
  const written = readStatement(row),
    { month, makerUserId, cents, people } = written,
    finalAt = row.ledgerPeriod.finalAt,
    ids = people.map(person => person.userId),
    now = monthOf(clock.epochMs());
  // Someone who shares it no more reads what was written then, and nothing about the others today.
  const splits = await splitsOf([makerUserId]),
    shares =
      makerUserId === userId ||
      [now, addMonths(now, 1)].some(of => splits(makerUserId, of).some(share => share.userId === userId));
  const payees = await payeesOf([...new Set([userId, ...ids])], clock),
    names = await namesOf([...ids, makerUserId]);
  const sent = Map.groupBy(
      await db.payout.findMany({
        where: { userId: { in: ids }, state: { in: [...WENT] }, run: { kind: "makers", period: { gte: month } } },
        select: {
          userId: true,
          state: true,
          wayId: true,
          paidAt: true,
          sendingAt: true,
          endedAt: true,
          createdAt: true,
          run: { select: { period: true } },
        },
      }),
      ({ userId }) => userId,
    ),
    sentTo = (one: string) => sent.get(one) ?? [];
  const held = await heldFor(userId),
    me = payees.get(userId)!,
    own = await ownPay(userId, me, [], held, await paydayNow(clock), clock),
    mine = people.find(person => person.userId === userId)?.cents ?? 0;
  const { paid, ...gone } = partsOf(mine, held, sentTo(userId), makerUserId, month),
    unpaid = mine > gone.waits + gone.fake && !paid,
    coming = unpaid ? own.coming : null;
  const finalOn = finalAt && chicagoDayOf(finalAt.getTime());
  const visible = (key: string) => showPool || (key !== "creators" && key !== "creators-back");
  return {
    id,
    month,
    studio: names.get(makerUserId) ?? null,
    finalOn,
    paid: paid?.paidAt ? chicagoDayOf(paid.paidAt.getTime()) : null,
    coming,
    overdue: unpaid && own.overdue,
    lines: (await linesOf([written]))[0]!.filter(line => visible(line.key)),
    cents,
    fake: gone.fake,
    mayAsk: stillAsks(finalAt, clock),
    questions: row.questions.map(asRead).filter(question => visible(question.line)),
    people: await Promise.all(
      people
        .map((person, at) => ({ ...person, key: personKey(at) }))
        .sort(bySize)
        .map(async ({ key, userId: one, percent, cents }) => {
          const you = one === userId,
            open = (you ? mine > gone.fake : cents > 0) && !(you ? paid : paidWithin(sentTo(one), month)),
            waits = open && (you || (shares && names.get(one))) ? waitsOf(payees.get(one), pays) : null;
          return {
            key,
            name: names.get(one) ?? null,
            you,
            percent,
            cents,
            way: !you ? null : paid ? await wayEnd(paid.wayId) : coming ? own.way : null,
            mine: !you ? null : waits ? "waits" : gone.waits ? "part" : null,
            waits: you ? null : waits,
          };
        }),
    ),
  };
}
