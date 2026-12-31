import { CALENDAR_ZONE, chicagoDayOf, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { bringerOf, addDays, addMonths, finalFrom, startOf, type Day, type Month } from "../calendar.ts";
import { cameBackOf, type PoolMonth } from "../month.ts";
import type { Down, Payouts, Takings } from "../ports.ts";
import { RULES } from "../rules.ts";
import { partOf } from "../sums.ts";
import { FINAL_ASK, settledOf } from "./fixes.ts";
import {
  CUSTODIAN,
  doesNotFit,
  nextToClose,
  notOlder,
  nothingYet,
  UNPOSTED,
  type Counted,
  type MoneyDay,
} from "./incoming.ts";
import { ENTRY_KEYS, inLedger, type LedgerTx } from "./ledger.ts";
import { alarm } from "../../../lib/server/alarm.ts";

// A month closes, it is compared with the provider, and what its pool is shared by. A closed month is never opened again and nothing
// is dated into it any more, so what is read here for a closed month stays the same from its check until it is final.

/** The days before `end` that play wasn't added up for, from `start` on, or from the day of the first membership payment when that is later. */
export async function daysMissing(tx: LedgerTx, start: Day | null, end: Day): Promise<Day[]> {
  const {
    _min: { paidAt },
  } = await tx.membershipCharge.aggregate({ _min: { paidAt: true } });
  if (!paidAt) return [];
  const first = chicagoDayOf(paidAt.getTime()),
    from = start && start > first ? start : first,
    missing: Day[] = [];
  const done = await tx.playDayRun.findMany({
    where: { day: { gte: new Date(from), lt: new Date(end) } },
    select: { day: true },
  });
  const had = new Set(done.map(({ day }) => day.toISOString().slice(0, 10)));
  for (let day = from; day < end; day = addDays(day, 1)) if (!had.has(day)) missing.push(day);
  return missing;
}

/** Closes every month whose 8th has come, in order. One that has to wait holds up every month after it. */
export async function closeMonths(day: MoneyDay): Promise<Counted> {
  await notOlder();
  const all = nothingYet();
  for (;;) {
    if (!day.hasTime()) {
      // There may be more after it, but this is the one the next run begins with.
      if (await nextToClose(prisma(), day.now)) all.left = 1;
      return all;
    }
    const next = await inLedger(tx => closeNext(tx, day));
    if (next === "waits") all.waiting++;
    else if (next && "stranger" in next) doesNotFit(all, next.stranger, "stranger");
    if (next === null || next === "waits" || "stranger" in next) return all;
    all.posted++;
    for (const id of next.missed) doesNotFit(all, id, "missed");
  }
}

/**
 * A month waits for a day of play that isn't added up, and until the 10th for a payment of its time that this run left or got no
 * answer for. From the 10th on it closes without those and says which they are: they count in the next month. One of an earlier month
 * is named and holds up nothing, or a payment that never gets an answer would hold every month to its 10th. A payment whose fee the
 * provider doesn't know yet holds up nothing, and neither does a refund: it counts in the month that is open when it is posted.
 */
async function closeNext(
  tx: LedgerTx,
  { now, answered }: MoneyDay,
): Promise<{ missed: string[] } | "waits" | { stranger: Month } | null> {
  const period = await nextToClose(tx, now);
  if (!period) return null;
  const stranger = await tx.journalEntry.findFirst({
    select: { id: true },
    where: {
      period,
      OR: [
        { stripeInvoiceId: { not: null } },
        { NOT: { OR: ENTRY_KEYS.map(key => ({ idempotencyKey: { startsWith: `${key}:` } })) } },
      ],
    },
  });
  if (stranger) return { stranger: period };
  const ends = `${addMonths(period, 1)}-01`;
  if ((await daysMissing(tx, `${period}-01`, ends)).length) return "waits";
  const unposted = await tx.$queryRaw<{ id: string; own: boolean }[]>(Prisma.sql`
    SELECT due."id", due."at" >= ${startOf(`${period}-01`)} AS "own" FROM (${UNPOSTED}) due WHERE due."at" < ${startOf(ends)} ORDER BY due."id"`);
  const missed = unposted.filter(({ id }) => !answered.has(id));
  if (missed.some(({ own }) => own) && chicagoDayOf(now.getTime()) < finalFrom(period)) return "waits";
  await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
  await tx.ledgerPeriod.update({ where: { period }, data: { state: "closed", closedAt: now } });
  return { missed: missed.map(({ id }) => id) };
}

/** Whether a month is closed or final, so that nothing goes into it but what makes it final. */
export const hasClosed = async (month: Month) =>
  (await prisma().ledgerPeriod.count({ where: { period: month, state: { not: "open" } } })) > 0;

type Listed = Exclude<Awaited<ReturnType<Takings["report"]>>, Down>[number];
interface ProviderSays {
  report: readonly Listed[];
  held: Exclude<Awaited<ReturnType<Payouts["held"]>>, Down>;
}

/** One thing that keeps a month from going final. A payment, a refund and a dispute have the provider's own id, and a payout has ours. */
export type Difference =
  /** On one list and not on the other, which is null, or with another amount. */
  | { what: Listed["kind"]; id: string; ours: number | null; theirs: number | null }
  /** It has waited over 14 days for its fee. */
  | { what: "late_payment" | "late_refund"; id: string; cents: number }
  /** A payout sent less than a day ago with no answer yet. The next look will most likely settle it. */
  | { what: "sending"; id: string; cents: number }
  /** What the provider holds, and nothing that is unsure or waits explains the gap. */
  | { what: "held"; ours: number; theirs: number }
  /** So many more than are written down here. */
  | { what: "more"; count: number };
/** The most that one check writes down. A provider's empty list would be every payment of the month. */
const MOST_WRITTEN = 200;

const DAY_MS = 864e5,
  MOST_WAIT_MS = 14 * DAY_MS;
/** With more payouts than this that nobody can explain, none explains a gap: of ten, some add up to nearly any small shortage by chance. */
const MOST_UNSURE = 3;

interface Waiting {
  /** Our own, which the daily job names it by. */
  id: string;
  /** The provider's, of its payment. */
  paymentId: string;
  cents: number;
  at: Date;
}

/** What is on each list, by what it is and its id. One that is there twice counts twice. */
function byId(rows: readonly Listed[]) {
  const all = new Map<string, Listed>();
  for (const row of rows)
    all.set(`${row.kind}:${row.id}`, { ...row, cents: row.cents + (all.get(`${row.kind}:${row.id}`)?.cents ?? 0) });
  return all;
}

/**
 * Everything that happened in a month, as our own rows have it, whichever month it was posted in, and also when it still waits. A row
 * a fix may have settled has the id that fix names it by.
 */
async function oursIn(tx: LedgerTx, month: Month, waiting: readonly Waiting[]): Promise<(Listed & { row?: string })[]> {
  const from = startOf(`${month}-01`),
    to = startOf(`${addMonths(month, 1)}-01`),
    during = { gte: from, lt: to };
  const paid = await tx.moneyIn.findMany({ where: { at: during }, select: { paymentId: true, cents: true } });
  const back = await tx.membershipRefund.findMany({
    where: { at: during },
    select: { id: true, cents: true, charge: { select: { providerPaymentId: true } } },
  });
  const disputes = await tx.moneyDispute.findMany({
    where: { openedAt: during },
    select: { providerDisputeId: true, cents: true },
  });
  return [
    ...paid.map(({ paymentId, cents }) => ({ kind: "payment" as const, id: paymentId, cents })),
    ...waiting
      .filter(({ at }) => at >= from && at < to)
      .map(({ id, paymentId, cents }) => ({ kind: "payment" as const, id: paymentId, cents, row: id })),
    ...back.map(({ id, charge, cents }) => ({ kind: "refund" as const, id: charge.providerPaymentId, cents, row: id })),
    ...disputes.map(({ providerDisputeId, cents }) => ({
      kind: "dispute" as const,
      id: providerDisputeId,
      cents,
      row: providerDisputeId,
    })),
  ];
}

/** The line of a payout's own cost. */
const COST = Prisma.sql`FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id" AND l."account" = 'platform:costs'`;
/**
 * The payouts we count as gone though the last thing the provider said of them is that they failed, with no word about the money, and
 * what each of them cost. A question with no answer yet, or that got none, says nothing.
 */
const stuckPayouts = (tx: LedgerTx) =>
  tx.$queryRaw<{ id: string; cents: number; feeCents: number }[]>(Prisma.sql`
  SELECT p."id", p."sentCents" AS "cents", coalesce((SELECT sum(l."amount") ${COST} WHERE e."idempotencyKey" = 'payout:' || p."id" || ':cost'), 0)::int AS "feeCents"
  FROM "Payout" p WHERE p."state" IN ('sent', 'paid') AND (SELECT c."answer" FROM "PayoutCall" c
    WHERE c."payoutId" = p."id" AND c."answer" NOT IN ('asking', 'down') ORDER BY c."at" DESC, c."id" DESC LIMIT 1) = 'stuck' ORDER BY p."id"`);

interface Unsure {
  /** Sent over a day ago, and nobody knows whether they left. */
  sending: readonly { id: string; cents: number }[];
  stuck: Awaited<ReturnType<typeof stuckPayouts>>;
  mostFeeCents: number;
  waitingCents: number;
}
/**
 * Which whole payouts explain that the provider holds `gap` more than our books, or null. One that left took its cents and a fee of at
 * most the most a payout has cost. One that is back brought its cents, with its own fee or without. What is left over then can only
 * be payments that wait for their fee. The answer with the fewest payouts counts.
 */
function explain(gap: number, { sending, stuck, mostFeeCents, waitingCents }: Unsure) {
  let ways = [{ left: gap, goneCents: 0, backCents: 0, gone: [] as string[], back: [] as string[] }];
  if (sending.length + stuck.length <= MOST_UNSURE) {
    for (const { id, cents } of sending)
      ways = ways.flatMap(way => [
        way,
        { ...way, left: way.left + cents, goneCents: way.goneCents + cents, gone: [...way.gone, id] },
      ]);
    for (const { id, cents, feeCents } of stuck)
      ways = ways.flatMap(way => [
        way,
        ...[...new Set([cents, cents + feeCents])].map(all => ({
          ...way,
          left: way.left - all,
          backCents: way.backCents + all,
          back: [...way.back, id],
        })),
      ]);
  }
  const moved = ({ gone, back }: (typeof ways)[number]) => gone.length + back.length;
  const [first] = ways
    .filter(({ left, gone }) => left <= waitingCents && left >= -gone.length * mostFeeCents)
    .sort((a, b) => moved(a) - moved(b));
  if (!first) return null;
  const { left, goneCents, backCents, gone, back } = first;
  return { goneCents: goneCents + Math.max(-left, 0), backCents, gone, back };
}

/**
 * How often money has moved, by our own rows: each line of what the provider holds, and each refund, which has left the provider before
 * it is posted. The provider's answer only fits the books when this is the same after it as before.
 */
export async function countMoves(db: LedgerTx = prisma()): Promise<number> {
  const [row] = await db.$queryRaw<{ moves: number }[]>(Prisma.sql`
    SELECT ((SELECT count(*) FROM "JournalLine" WHERE "account" = 'coinflow:held') + (SELECT count(*) FROM "MembershipRefund"))::int AS "moves"`);
  return row!.moves;
}

/**
 * Compares a month with what the provider says of it, and keeps the answer for good. By id for all that happened in that month, and by
 * sum for what the provider holds now. What only waits is named beside it, because a check that lists anything doesn't agree. What a fix
 * settled never comes into the books, so it doesn't wait and isn't looked for by its id. The sum still counts its money.
 *
 * Only a payment the provider said `wait` for in this run may excuse that it holds more. One from before the run that was left, got no
 * answer or couldn't be posted would hide a shortage of up to its price, so then nothing can be said, and nothing is written.
 *
 * It answers `moved`, and writes nothing, when money came or went since the run began and isn't in the books, or moved after the provider
 * was asked: the gap that makes is nobody's mistake. It answers `asked`, and writes nothing either, while an ask to make the month final waits: a
 * newer check would leave that ask with an old one, and nobody could say yes to it.
 */
export const compareMonth = (
  month: Month,
  { report, held }: ProviderSays,
  run: Pick<MoneyDay, "now" | "answered" | "refundFees"> & { moves: number },
  by: string,
  clock: Clock,
) =>
  inLedger(async tx => {
    // After the wait for the lock, so a check is never older than what it read.
    const now = new Date(clock.epochMs());
    if (await tx.staffAsk.count({ where: { kind: FINAL_ASK, subjectKind: "month", subjectId: month, answer: null } }))
      return { problem: "asked" as const };
    const payments = await tx.$queryRaw<Waiting[]>(
      Prisma.sql`SELECT due."id", due."paymentId", due."cents", due."at" FROM (${UNPOSTED}) due ORDER BY due."at", due."id"`,
    );
    const refunds = await tx.$queryRaw<Waiting[]>(Prisma.sql`
    SELECT r."id", c."providerPaymentId" AS "paymentId", r."cents", r."at" FROM "MembershipRefund" r JOIN "MembershipCharge" c ON c."id" = r."chargeId"
    WHERE NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'refund:' || r."id") ORDER BY r."at", r."id"`);
    const all = await oursIn(tx, month, payments);
    const settled = await settledOf(
      [...payments, ...refunds, ...[...all, ...report].filter(({ kind }) => kind === "dispute")],
      tx,
    );
    const isOpen = ({ id }: Waiting) => !settled.has(id),
      openPayments = payments.filter(isOpen),
      openRefunds = refunds.filter(isOpen);
    if ([...openPayments, ...openRefunds].some(({ at }) => at > run.now) || (await countMoves(tx)) !== run.moves)
      return "moved" as const;
    const [silent, ...others] = openPayments.filter(({ id }) => !run.answered.has(id));
    if (silent) {
      alarm(
        `A month can't be checked: nothing is known of ${silent.id}${others.length ? ` and ${others.length} more` : ""}`,
      );
      return { problem: "down" as const };
    }
    const isLate = ({ at }: Waiting) => now.getTime() - at.getTime() > MOST_WAIT_MS;
    const waitingPayments = openPayments.filter(row => run.answered.get(row.id) === "waits" && !isLate(row)),
      waitingRefunds = openRefunds.filter(row => !isLate(row));
    const sum = (rows: readonly { cents: number }[]) => rows.reduce((all, { cents }) => all + cents, 0);

    // A payment that came as two has a row that is posted beside the settled one, and that one is still looked for.
    const ours = byId(all.filter(({ row }) => !row || !settled.has(row))),
      theirs = byId(report);
    const settledKeys = new Set([
      ...payments.filter(row => !isOpen(row)).map(({ paymentId }) => `payment:${paymentId}`),
      ...refunds.filter(row => !isOpen(row)).map(({ paymentId }) => `refund:${paymentId}`),
      ...[...settled].map(id => `dispute:${id}`),
    ]);
    const differences: Difference[] = [...new Map([...ours, ...theirs])].flatMap(([key, { kind, id }]) => {
      const both = { ours: ours.get(key)?.cents ?? null, theirs: theirs.get(key)?.cents ?? null };
      return both.ours === both.theirs || (settledKeys.has(key) && !ours.has(key)) ? [] : [{ what: kind, id, ...both }];
    });
    for (const { paymentId, cents } of openPayments.filter(isLate))
      differences.push({ what: "late_payment", id: paymentId, cents });
    for (const { paymentId, cents } of openRefunds.filter(isLate))
      differences.push({ what: "late_refund", id: paymentId, cents });

    const unsure = (
      await tx.payout.findMany({
        where: { state: "sending" },
        orderBy: { id: "asc" },
        select: { id: true, sentCents: true, sendingAt: true },
      })
    ).map(({ id, sentCents, sendingAt }) => ({
      id,
      cents: sentCents ?? 0,
      isOld: !!sendingAt && now.getTime() - sendingAt.getTime() > DAY_MS,
    }));
    for (const { id, cents, isOld } of unsure) if (!isOld) differences.push({ what: "sending", id, cents });
    const [most] = await tx.$queryRaw<{ cents: number }[]>(
      Prisma.sql`SELECT coalesce(max(l."amount"), 0)::int AS "cents" ${COST} WHERE e."idempotencyKey" LIKE 'payout:%:cost'`,
    );

    const account = await tx.journalLine.aggregate({ where: { account: "coinflow:held" }, _sum: { amount: true } });
    const oursCents = Number(account._sum.amount ?? 0n),
      theirsCents = held.readyCents + held.comingCents - held.owedCents;
    // A refund that waits has left the provider and not our books, all of it, and so has what the provider said that it cost.
    const waitingCents = sum(waitingPayments),
      waitingBackCents =
        sum(waitingRefunds) + waitingRefunds.reduce((all, { id }) => all + (run.refundFees.get(id) ?? 0), 0);
    const explained = explain(theirsCents - oursCents + waitingBackCents, {
      sending: unsure.filter(({ isOld }) => isOld),
      stuck: await stuckPayouts(tx),
      mostFeeCents: most!.cents,
      waitingCents,
    });
    if (!explained) differences.push({ what: "held", ours: oursCents, theirs: theirsCents });

    const { goneCents, backCents, gone, back } = explained ?? { goneCents: 0, backCents: 0, gone: [], back: [] },
      agrees = !differences.length;
    // What the provider holds is about everyone's month, so it stays in sight also when the list is cut.
    const written: Difference[] =
      differences.length > MOST_WRITTEN
        ? [{ what: "more", count: differences.length - MOST_WRITTEN }, ...differences.slice(-MOST_WRITTEN)]
        : differences;
    const { id } = await tx.monthCheck.create({
      select: { id: true },
      data: {
        period: month,
        oursCents,
        theirsCents,
        waitingCents,
        waitingBackCents,
        goneCents,
        backCents,
        entries: await tx.journalEntry.count({ where: { period: month } }),
        differences: written,
        agrees,
        byId: by,
        at: now,
      },
    });
    // By the provider's id, as in what is written down.
    const named = (rows: readonly Waiting[]) => rows.map(({ paymentId, cents, at }) => ({ id: paymentId, cents, at }));
    return {
      id,
      agrees,
      differences: written,
      oursCents,
      theirsCents,
      waitingCents,
      waitingBackCents,
      goneCents,
      backCents,
      waitingPayments: named(waitingPayments),
      waitingRefunds: named(waitingRefunds),
      gone,
      back,
    };
  });

/** Whether a payment stood at the end of a month: it was never given back, or that was turned round. Without a month, as it stands now. */
export const stood = (month?: Month) => Prisma.sql`coalesce((SELECT b."kind" = 'reversed' FROM "MoneyBack" b
  WHERE b."moneyInId" = m."id" ${month ? Prisma.sql`AND b."period" <= ${month}` : Prisma.empty} ORDER BY b."turn" DESC LIMIT 1), true)`;
/** The month whose pool a payment reached. One for longer than 31 days reaches none before it is split. */
export const REACHED = Prisma.sql`(CASE WHEN m."laterUntil" IS NULL THEN m."period" ELSE (SELECT e."period" FROM "JournalEntry" e WHERE e."idempotencyKey" = 'later:' || m."sourceId") END)`;
/** A day of play that a payment covers, from the day it starts to the day it ends. */
export const COVERS = Prisma.sql`c."userId" = d."userId" AND d."day" BETWEEN (c."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date AND (c."periodEnd" AT TIME ZONE ${CALENDAR_ZONE})::date`;
/**
 * Not on a game whose maker had left by that day. Of a month that was shared, that is the maker its share names, because Ruken holds
 * the game once they are gone.
 */
export const earns = (month: Month) => Prisma.sql`NOT EXISTS (SELECT 1 FROM "Game" g
  LEFT JOIN "PoolShare" h ON h."period" = ${month} AND h."kind" = 'play' AND h."gameId" = g."id"
  JOIN "MoneyLeaving" l ON l."userId" = coalesce(h."makerUserId", g."makerUserId") WHERE g."id" = d."gameId" AND l."lastDay" < d."day")`;
/** A payment in the books by the end of the month that covers a day and stood. */
const covered = (
  month: Month,
  only: Prisma.Sql,
) => Prisma.sql`EXISTS (SELECT 1 FROM "MembershipCharge" c JOIN "MoneyIn" m ON m."kind" = 'membership' AND m."sourceId" = c."id"
  WHERE ${COVERS} AND m."period" <= ${month} AND ${stood(month)} AND ${only})`;

/**
 * Each game's share of a final month that came mostly from new accounts: over half of its paid hours are of accounts made less than 30 days before the month ended. One that
 * somebody held, or held and let go, was looked at. A payment for longer than a month reaches a pool only after that, so none of its hours can be a new account's.
 */
export const youngShares = (month: Month) =>
  prisma().$queryRaw<{ gameId: string; studio: string; name: string; cents: bigint }[]>(Prisma.sql`
  SELECT p."gameId", p."makerUserId" AS "studio", g."name", p."amountCents" AS "cents" FROM "PoolShare" p JOIN "Game" g ON g."id" = p."gameId"
  JOIN (SELECT d."gameId", sum(d."seconds") AS "young" FROM "PlayDay" d JOIN "User" u ON u."id" = d."userId"
    WHERE d."day" >= ${month + "-01"}::date AND d."day" < ${addMonths(month, 1) + "-01"}::date AND u."createdAt" > ${startOf(addDays(addMonths(month, 1) + "-01", -30))} AND ${earns(month)}
      AND ${covered(month, Prisma.sql`m."laterUntil" IS NULL`)} AND NOT ${covered(month, Prisma.sql`m."laterUntil" IS NOT NULL`)}
    GROUP BY d."gameId") y ON y."gameId" = p."gameId"
  WHERE p."period" = ${month} AND p."kind" = 'play' AND p."amountCents" > 0 AND 2 * y."young" > p."seconds"
    AND NOT EXISTS (SELECT 1 FROM "MoneyHold" h WHERE h."studioUserId" = p."makerUserId" AND h."period" = p."period" AND (h."gameId" IS NULL OR h."gameId" = p."gameId")
      AND NOT EXISTS (SELECT FROM "CreatorHold" c WHERE c."holdId" = h.id))
  ORDER BY p."amountCents" DESC, p."gameId"`);

interface Reached {
  id: string;
  userId: string;
  cents: number;
  rules: number;
  at: Date;
  laterUntil: Date | null;
  stands: boolean;
  startedAt: Date | null;
  broughtBy: string | null;
  lastDay: Date | null;
  firstPaidAt: Date;
  fanOf: string | null;
}

const dayOf = (date: Date): Day => date.toISOString().slice(0, 10);

/**
 * That a `MembershipStart` as `s` isn't one of V1's, which are all Stripe's and which nothing writes any more. V1 kept who brought
 * someone too, but its money isn't in these books, so none of its starts counts for a maker. It is still their first one.
 */
export const OF_NOW = Prisma.sql`s."provider" <> 'stripe'`;

/** The payments that reached a month's pool and stood as it ended, each with the maker who brought its member. */
const reachedIn = (tx: LedgerTx, month: Month, only = Prisma.empty) =>
  tx.$queryRaw<Reached[]>(Prisma.sql`
  SELECT m."id", c."userId", m."makersCents" AS "cents", m."rules", m."at", m."laterUntil", ${stood()} AS "stands",
    s."startedAt", u."id" AS "broughtBy", l."lastDay", f."makerUserId" AS "fanOf",
    (SELECT min(p."paidAt") FROM "MembershipCharge" p WHERE p."userId" = c."userId") AS "firstPaidAt"
  FROM "MoneyIn" m JOIN "MembershipCharge" c ON c."id" = m."sourceId"
  LEFT JOIN LATERAL (SELECT * FROM "MembershipStart" t WHERE t."userId" = c."userId" ORDER BY t."startedAt", t."id" LIMIT 1) s ON true
  LEFT JOIN "User" u ON u."id" = s."broughtByUserId" AND ${OF_NOW} AND u."status" <> 'deleted' AND u."id" <> ${CUSTODIAN}
  LEFT JOIN "MoneyLeaving" l ON l."userId" = u."id"
  LEFT JOIN "StudioLine" f ON f."kind" = 'fan' AND f."refId" = m."id"
  WHERE m."kind" = 'membership' AND ${REACHED} = ${month} AND ${stood(month)} ${only} ORDER BY m."id"`);

/** The maker a payment counts for. They earned it when they were still here on the day it was paid, or was split. */
function bringerFor(
  { userId, at, laterUntil, stands, startedAt, broughtBy: maker, lastDay, firstPaidAt }: Reached,
  months: number,
) {
  const earned = laterUntil ? addDays(dayOf(laterUntil), 1) : chicagoDayOf(at.getTime());
  if (!stands || !startedAt || (lastDay && dayOf(lastDay) < earned)) return null;
  return bringerOf({ userId, starts: [{ startedAt, broughtBy: maker }], firstPaidAt }, at, months);
}

const rulesOf = (paid: Pick<Reached, "rules">) => RULES.find(({ number }) => number === paid.rules)!;

/** What the fans these makers brought have put aside for them so far in a month that isn't final. */
export async function fansSoFar(tx: LedgerTx, month: Month, makers: readonly string[]): Promise<Map<string, bigint>> {
  const all = new Map<string, bigint>();
  for (const paid of makers.length
    ? await reachedIn(tx, month, Prisma.sql`AND u."id" IN (${Prisma.join([...makers])})`)
    : []) {
    const { fanMonths, fanPercent } = rulesOf(paid),
      maker = bringerFor(paid, fanMonths);
    if (maker) all.set(maker, (all.get(maker) ?? 0n) + partOf(BigInt(paid.cents), fanPercent));
  }
  return all;
}

/**
 * What a month's pool is shared by, as `sharePool` takes it. It writes nothing. A payment counts by how it stood as the month ended,
 * but one given back since then makes no fan part, because the refund already took all of it from the pool.
 *
 * Once the month was shared, it answers with what it was shared by: the pool, the games and the fans that were written down.
 */
export async function poolOf(tx: LedgerTx, month: Month): Promise<PoolMonth> {
  const before = addMonths(month, -1),
    begins = `${month}-01`,
    next = `${addMonths(month, 1)}-01`,
    account = `pool:premium:${month}`;
  const run = await tx.poolRun.findUnique({ where: { period: month }, select: { poolCents: true } });
  const holds = await tx.journalLine.aggregate({ where: { account }, _sum: { amount: true } });
  const carried = await tx.poolRun.findUnique({ where: { period: before }, select: { carryCents: true } });
  const fake = await tx.journalLine.aggregate({
    where: { account, entry: { idempotencyKey: { startsWith: "hold:", endsWith: ":fake" } } },
    _sum: { amount: true },
  });

  const reached = await reachedIn(tx, month);
  // A day two of someone's longer payments touch is the first one's.
  const longPlay = await tx.$queryRaw<{ id: string; gameId: string; seconds: number }[]>(Prisma.sql`
    SELECT y."id", d."gameId", sum(d."seconds")::int AS "seconds"
    FROM "MoneyIn" y JOIN "JournalEntry" e ON e."idempotencyKey" = 'later:' || y."sourceId" AND e."period" = ${month}
    JOIN "MembershipCharge" o ON o."id" = y."sourceId"
    JOIN "PlayDay" d ON d."userId" = o."userId" AND d."day" BETWEEN (o."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date AND y."laterUntil"
    WHERE ${earns(month)} AND NOT ${covered(month, Prisma.sql`m."laterUntil" IS NOT NULL AND (c."periodStart", c."id") < (o."periodStart", o."id")`)}
    GROUP BY y."id", d."gameId" ORDER BY y."id", d."gameId"`);
  const play = await tx.$queryRaw<{ userId: string; gameId: string; seconds: number }[]>(Prisma.sql`
    SELECT d."userId", d."gameId", sum(d."seconds")::int AS "seconds" FROM "PlayDay" d
    WHERE d."day" >= ${begins}::date AND d."day" < ${next}::date AND ${earns(month)}
      AND ${covered(month, Prisma.sql`m."laterUntil" IS NULL`)} AND NOT ${covered(month, Prisma.sql`m."laterUntil" IS NOT NULL`)}
    GROUP BY d."userId", d."gameId" ORDER BY d."userId", d."gameId"`);
  // `makersCents` of a payment that turned is the pool's part without the fan's, which went back to the maker who brought them.
  const turned = await tx.$queryRaw<{ cents: number; backAtStart: boolean; backAtEnd: boolean }[]>(Prisma.sql`
    SELECT z."makersCents" AS "cents", NOT ${stood(before)} AS "backAtStart", NOT ${stood(month)} AS "backAtEnd"
    FROM "MoneyIn" m JOIN LATERAL (SELECT b."makersCents" FROM "MoneyBack" b WHERE b."moneyInId" = m."id" AND b."period" = ${month} ORDER BY b."turn" DESC LIMIT 1) z ON true
    WHERE m."kind" = 'membership' AND ${REACHED} < ${month}`);
  const leftOut = run
    ? await tx.$queryRaw<{ id: string }[]>(
        Prisma.sql`SELECT g."id" FROM "Game" g WHERE NOT EXISTS (SELECT 1 FROM "PoolShare" p WHERE p."period" = ${month} AND p."kind" = 'play' AND p."gameId" = g."id")`,
      )
    : await tx.$queryRaw<
        { id: string }[]
      >(Prisma.sql`SELECT g."id" FROM "Game" g LEFT JOIN "MoneyLeaving" l ON l."userId" = g."makerUserId"
        WHERE g."makerUserId" = ${CUSTODIAN} OR l."lastDay" < ${begins}::date`);

  const hours = Map.groupBy(longPlay, ({ id }) => id);
  return {
    poolCents: run ? run.poolCents : -(holds._sum.amount ?? 0n),
    payments: reached.map(paid => {
      const { fanPercent, fanMonths } = rulesOf(paid);
      return {
        id: paid.id,
        userId: paid.userId,
        cents: BigInt(paid.cents),
        rules: paid.rules,
        fanPercent,
        broughtBy: run ? paid.fanOf : bringerFor(paid, fanMonths),
        ...(paid.laterUntil && {
          longPlay: (hours.get(paid.id) ?? []).map(({ gameId, seconds }) => ({ gameId, seconds })),
        }),
      };
    }),
    play,
    carriedCents: carried?.carryCents ?? 0n,
    cameBackCents:
      cameBackOf(turned.map(({ cents, ...when }) => ({ poolCents: BigInt(cents), ...when }))) -
      (fake._sum.amount ?? 0n),
    leftOut: new Set(leftOut.map(({ id }) => id)),
  };
}
