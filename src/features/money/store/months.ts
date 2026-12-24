import { CALENDAR_ZONE, chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addDays, addMonths, closesOn, finalFrom, startOf, toMonth, type Day, type Month } from "../calendar.ts";
import { bringerOf, cameBackOf, type PoolMonth } from "../month.ts";
import type { Down, Payouts, Takings } from "../ports.ts";
import { RULES } from "../rules.ts";
import { CUSTODIAN, doesNotFit, notOlder, nothingYet, UNPOSTED, type Counted, type MoneyDay } from "./incoming.ts";
import { ENTRY_KEYS, inLedger, type LedgerTx } from "./ledger.ts";
import { daysMissing } from "./play-days.ts";

// A month closes, it is compared with the provider, and what its pool is shared by. A closed month is never opened again and nothing
// is dated into it any more, so what is read here for a closed month stays the same from its check until it is final.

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

/** The month that closes next, once its 8th has come. Months close in order, also one nothing was posted into. */
async function nextToClose(tx: LedgerTx, now: Date): Promise<Month | null> {
  if (!await tx.moneyIn.findFirst({ select: { id: true } })) return null;
  const last = await tx.ledgerPeriod.findFirst({ where: { state: { not: "open" } }, orderBy: { period: "desc" }, select: { period: true } });
  const first = last ?? await tx.ledgerPeriod.findFirstOrThrow({ orderBy: { period: "asc" }, select: { period: true } });
  const period = last ? addMonths(toMonth(last.period), 1) : toMonth(first.period);
  return chicagoDayOf(now.getTime()) < closesOn(period) ? null : period;
}

/**
 * A month waits for a day of play that isn't added up, and until the 10th for a payment of its time that this run left or got no
 * answer for. From the 10th on it closes without those and says which they are: they count in the next month. A payment whose fee the
 * provider doesn't know yet holds up nothing.
 */
async function closeNext(tx: LedgerTx, { now, answered }: MoneyDay): Promise<{ missed: string[] } | "waits" | { stranger: Month } | null> {
  const period = await nextToClose(tx, now);
  if (!period) return null;
  const stranger = await tx.journalEntry.findFirst({ select: { id: true }, where: { period,
    OR: [{ stripeInvoiceId: { not: null } }, { NOT: { OR: ENTRY_KEYS.map(key => ({ idempotencyKey: { startsWith: `${key}:` } })) } }] } });
  if (stranger) return { stranger: period };
  const ends = `${addMonths(period, 1)}-01`;
  if ((await daysMissing(tx, `${period}-01`, ends)).length) return "waits";
  const unposted = await tx.$queryRaw<{ id: string }[]>`SELECT due."id" FROM (${UNPOSTED}) due WHERE due."at" < ${startOf(ends)} ORDER BY due."id"`;
  const missed = unposted.map(({ id }) => id).filter(id => !answered.has(id));
  if (missed.length && chicagoDayOf(now.getTime()) < finalFrom(period)) return "waits";
  await tx.ledgerPeriod.createMany({ data: { period }, skipDuplicates: true });
  await tx.ledgerPeriod.update({ where: { period }, data: { state: "closed", closedAt: now } });
  return { missed };
}

/** Whether a month is closed or final, so that nothing goes into it but what makes it final. */
export const hasClosed = async (month: Month) => await prisma().ledgerPeriod.count({ where: { period: month, state: { not: "open" } } }) > 0;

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

const DAY_MS = 864e5, MOST_WAIT_MS = 14 * DAY_MS;
/** With more payouts than this that nobody can explain, some of them would add up to nearly any gap, so none explains one. */
const MOST_UNSURE = 10;

interface Waiting {
  id: string;
  cents: number;
  at: Date;
}

/** What is on each list, by what it is and its id. One that is there twice counts twice. */
function byId(rows: readonly Listed[]) {
  const all = new Map<string, Listed>();
  for (const row of rows) all.set(`${row.kind}:${row.id}`, { ...row, cents: row.cents + (all.get(`${row.kind}:${row.id}`)?.cents ?? 0) });
  return all;
}

/** Everything that happened in a month, as our own rows have it, whichever month it was posted in, and also when it still waits. */
async function oursIn(tx: LedgerTx, month: Month, waiting: readonly Waiting[]): Promise<Listed[]> {
  const from = startOf(`${month}-01`), to = startOf(`${addMonths(month, 1)}-01`), during = { gte: from, lt: to };
  const paid = await tx.moneyIn.findMany({ where: { at: during }, select: { paymentId: true, cents: true } });
  const back = await tx.membershipRefund.findMany({ where: { at: during }, select: { cents: true, charge: { select: { providerPaymentId: true } } } });
  const disputes = await tx.moneyDispute.findMany({ where: { openedAt: during }, select: { providerDisputeId: true, cents: true } });
  return [
    ...paid.map(({ paymentId, cents }) => ({ kind: "payment" as const, id: paymentId, cents })),
    ...waiting.filter(({ at }) => at >= from && at < to).map(({ id, cents }) => ({ kind: "payment" as const, id, cents })),
    ...back.map(({ charge, cents }) => ({ kind: "refund" as const, id: charge.providerPaymentId, cents })),
    ...disputes.map(({ providerDisputeId, cents }) => ({ kind: "dispute" as const, id: providerDisputeId, cents })),
  ];
}

/** The line of a payout's own cost. */
const COST = Prisma.sql`FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id" AND l."account" = 'platform:costs'`;
/**
 * The payouts we count as gone though the last thing the provider said of them is that they failed, with no word about the money, and
 * what each of them cost. A question with no answer yet, or that got none, says nothing.
 */
const stuckPayouts = (tx: LedgerTx) => tx.$queryRaw<{ id: string; cents: number; feeCents: number }[]>`
  SELECT p."id", p."sentCents" AS "cents", coalesce((SELECT sum(l."amount") ${COST} WHERE e."idempotencyKey" = 'payout:' || p."id" || ':cost'), 0)::int AS "feeCents"
  FROM "Payout" p WHERE p."state" IN ('sent', 'paid') AND (SELECT c."answer" FROM "PayoutCall" c
    WHERE c."payoutId" = p."id" AND c."answer" NOT IN ('asking', 'down') ORDER BY c."at" DESC, c."id" DESC LIMIT 1) = 'stuck' ORDER BY p."id"`;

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
    for (const { id, cents } of sending) ways = ways.flatMap(way => [way, { ...way, left: way.left + cents, goneCents: way.goneCents + cents, gone: [...way.gone, id] }]);
    for (const { id, cents, feeCents } of stuck) ways = ways.flatMap(way => [way, ...[...new Set([cents, cents + feeCents])].map(all =>
      ({ ...way, left: way.left - all, backCents: way.backCents + all, back: [...way.back, id] }))]);
  }
  const moved = ({ gone, back }: (typeof ways)[number]) => gone.length + back.length;
  const [first] = ways.filter(({ left, gone }) => left <= waitingCents && left >= -gone.length * mostFeeCents).sort((a, b) => moved(a) - moved(b));
  if (!first) return null;
  const { left, goneCents, backCents, gone, back } = first;
  return { goneCents: goneCents + Math.max(-left, 0), backCents, gone, back };
}

/**
 * Compares a month with what the provider says of it, and keeps the answer for good. By id for all that happened in that month, and by
 * sum for what the provider holds now. What only waits is named beside it, because a check that lists anything doesn't agree.
 */
export const compareMonth = (month: Month, { report, held }: ProviderSays, now: Date, by: string) => inLedger(async tx => {
  const payments = await tx.$queryRaw<Waiting[]>`SELECT due."paymentId" AS "id", due."cents", due."at" FROM (${UNPOSTED}) due ORDER BY due."at", due."id"`;
  const refunds = await tx.$queryRaw<Waiting[]>`
    SELECT c."providerPaymentId" AS "id", r."cents", r."at" FROM "MembershipRefund" r JOIN "MembershipCharge" c ON c."id" = r."chargeId"
    WHERE NOT EXISTS (SELECT 1 FROM "JournalEntry" e WHERE e."idempotencyKey" = 'refund:' || r."id") ORDER BY r."at", r."id"`;
  const isLate = ({ at }: Waiting) => now.getTime() - at.getTime() > MOST_WAIT_MS;
  const waitingPayments = payments.filter(row => !isLate(row)), waitingRefunds = refunds.filter(row => !isLate(row));
  const sum = (rows: readonly { cents: number }[]) => rows.reduce((all, { cents }) => all + cents, 0);

  const ours = byId(await oursIn(tx, month, payments)), theirs = byId(report);
  const differences: Difference[] = [...new Map([...ours, ...theirs])].flatMap(([key, { kind, id }]) => {
    const both = { ours: ours.get(key)?.cents ?? null, theirs: theirs.get(key)?.cents ?? null };
    return both.ours === both.theirs ? [] : [{ what: kind, id, ...both }];
  });
  for (const { id, cents } of payments.filter(isLate)) differences.push({ what: "late_payment", id, cents });
  for (const { id, cents } of refunds.filter(isLate)) differences.push({ what: "late_refund", id, cents });

  const unsure = (await tx.payout.findMany({ where: { state: "sending" }, orderBy: { id: "asc" }, select: { id: true, sentCents: true, sendingAt: true } }))
    .map(({ id, sentCents, sendingAt }) => ({ id, cents: sentCents ?? 0, isOld: !!sendingAt && now.getTime() - sendingAt.getTime() > DAY_MS }));
  for (const { id, cents, isOld } of unsure) if (!isOld) differences.push({ what: "sending", id, cents });
  const [most] = await tx.$queryRaw<{ cents: number }[]>`SELECT coalesce(max(l."amount"), 0)::int AS "cents" ${COST} WHERE e."idempotencyKey" LIKE 'payout:%:cost'`;

  const account = await tx.journalLine.aggregate({ where: { account: "coinflow:held" }, _sum: { amount: true } });
  const oursCents = Number(account._sum.amount ?? 0n), theirsCents = held.readyCents + held.comingCents - held.owedCents;
  const waitingCents = sum(waitingPayments), waitingBackCents = sum(waitingRefunds);
  // A refund that waits has left the provider and not our books, all of it.
  const explained = explain(theirsCents - oursCents + waitingBackCents, {
    sending: unsure.filter(({ isOld }) => isOld), stuck: await stuckPayouts(tx), mostFeeCents: most!.cents, waitingCents,
  });
  if (!explained) differences.push({ what: "held", ours: oursCents, theirs: theirsCents });

  const { goneCents, backCents, gone, back } = explained ?? { goneCents: 0, backCents: 0, gone: [], back: [] }, agrees = !differences.length;
  // What the provider holds is about everyone's month, so it stays in sight also when the list is cut.
  const written: Difference[] = differences.length > MOST_WRITTEN
    ? [{ what: "more", count: differences.length - MOST_WRITTEN }, ...differences.slice(-MOST_WRITTEN)] : differences;
  const { id } = await tx.monthCheck.create({ select: { id: true }, data: {
    period: month, oursCents, theirsCents, waitingCents, waitingBackCents, goneCents, backCents,
    entries: await tx.journalEntry.count({ where: { period: month } }), differences: written, agrees, byId: by, at: now,
  } });
  return { id, agrees, differences: written, oursCents, theirsCents, waitingPayments, waitingRefunds, gone, back };
});

/** Whether a payment stood at the end of a month: it was never given back, or that was turned round. Without a month, as it stands now. */
const stood = (month?: Month) => Prisma.sql`coalesce((SELECT b."kind" = 'reversed' FROM "MoneyBack" b
  WHERE b."moneyInId" = m."id" ${month ? Prisma.sql`AND b."period" <= ${month}` : Prisma.empty} ORDER BY b."turn" DESC LIMIT 1), true)`;
/** The month whose pool a payment reached. One for longer than 31 days reaches none before it is split. */
const REACHED = Prisma.sql`(CASE WHEN m."laterUntil" IS NULL THEN m."period" ELSE (SELECT e."period" FROM "JournalEntry" e WHERE e."idempotencyKey" = 'later:' || m."sourceId") END)`;
/** A day of play that a payment covers, from the day it starts to the day it ends. */
const COVERS = Prisma.sql`c."userId" = d."userId" AND d."day" BETWEEN (c."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date AND (c."periodEnd" AT TIME ZONE ${CALENDAR_ZONE})::date`;
/**
 * Not on a game whose maker had left by that day. Of a month that was shared, that is the maker its share names, because Ruken holds
 * the game once they are gone.
 */
const earns = (month: Month) => Prisma.sql`NOT EXISTS (SELECT 1 FROM "Game" g
  LEFT JOIN "PoolShare" h ON h."period" = ${month} AND h."kind" = 'play' AND h."gameId" = g."id"
  JOIN "MoneyLeaving" l ON l."userId" = coalesce(h."makerUserId", g."makerUserId") WHERE g."id" = d."gameId" AND l."lastDay" < d."day")`;
/** A payment in the books by the end of the month that covers a day and stood. */
const covered = (month: Month, only: Prisma.Sql) => Prisma.sql`EXISTS (SELECT 1 FROM "MembershipCharge" c JOIN "MoneyIn" m ON m."kind" = 'membership' AND m."sourceId" = c."id"
  WHERE ${COVERS} AND m."period" <= ${month} AND ${stood(month)} AND ${only})`;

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
 * What a month's pool is shared by, as `sharePool` takes it. It writes nothing. A payment counts by how it stood as the month ended,
 * but one given back since then makes no fan part, because the refund already took all of it from the pool.
 *
 * Once the month was shared, it answers with what it was shared by: the pool, the games and the fans that were written down.
 */
export async function poolOf(tx: LedgerTx, month: Month): Promise<PoolMonth> {
  const before = addMonths(month, -1), begins = `${month}-01`, next = `${addMonths(month, 1)}-01`, account = `pool:premium:${month}`;
  const run = await tx.poolRun.findUnique({ where: { period: month }, select: { poolCents: true } });
  const holds = await tx.journalLine.aggregate({ where: { account }, _sum: { amount: true } });
  const carried = await tx.poolRun.findUnique({ where: { period: before }, select: { carryCents: true } });
  const fake = await tx.journalLine.aggregate({ where: { account, entry: { idempotencyKey: { startsWith: "hold:", endsWith: ":fake" } } }, _sum: { amount: true } });

  const reached = await tx.$queryRaw<Reached[]>`
    SELECT m."id", c."userId", m."makersCents" AS "cents", m."rules", m."at", m."laterUntil", ${stood()} AS "stands",
      s."startedAt", u."id" AS "broughtBy", l."lastDay", f."makerUserId" AS "fanOf",
      (SELECT min(p."paidAt") FROM "MembershipCharge" p WHERE p."userId" = c."userId") AS "firstPaidAt"
    FROM "MoneyIn" m JOIN "MembershipCharge" c ON c."id" = m."sourceId"
    LEFT JOIN LATERAL (SELECT * FROM "MembershipStart" t WHERE t."userId" = c."userId" ORDER BY t."startedAt", t."id" LIMIT 1) s ON true
    LEFT JOIN "User" u ON u."id" = s."broughtByUserId" AND u."status" <> 'deleted' AND u."id" <> ${CUSTODIAN}
    LEFT JOIN "MoneyLeaving" l ON l."userId" = u."id"
    LEFT JOIN "StudioLine" f ON f."kind" = 'fan' AND f."refId" = m."id"
    WHERE m."kind" = 'membership' AND ${REACHED} = ${month} AND ${stood(month)} ORDER BY m."id"`;
  // A day two of someone's longer payments touch is the first one's.
  const longPlay = await tx.$queryRaw<{ id: string; gameId: string; seconds: number }[]>`
    SELECT y."id", d."gameId", sum(d."seconds")::int AS "seconds"
    FROM "MoneyIn" y JOIN "JournalEntry" e ON e."idempotencyKey" = 'later:' || y."sourceId" AND e."period" = ${month}
    JOIN "MembershipCharge" o ON o."id" = y."sourceId"
    JOIN "PlayDay" d ON d."userId" = o."userId" AND d."day" BETWEEN (o."periodStart" AT TIME ZONE ${CALENDAR_ZONE})::date AND y."laterUntil"
    WHERE ${earns(month)} AND NOT ${covered(month, Prisma.sql`m."laterUntil" IS NOT NULL AND (c."periodStart", c."id") < (o."periodStart", o."id")`)}
    GROUP BY y."id", d."gameId" ORDER BY y."id", d."gameId"`;
  const play = await tx.$queryRaw<{ userId: string; gameId: string; seconds: number }[]>`
    SELECT d."userId", d."gameId", sum(d."seconds")::int AS "seconds" FROM "PlayDay" d
    WHERE d."day" >= ${begins}::date AND d."day" < ${next}::date AND ${earns(month)}
      AND ${covered(month, Prisma.sql`m."laterUntil" IS NULL`)} AND NOT ${covered(month, Prisma.sql`m."laterUntil" IS NOT NULL`)}
    GROUP BY d."userId", d."gameId" ORDER BY d."userId", d."gameId"`;
  // `makersCents` of a payment that turned is the pool's part without the fan's, which went back to the maker who brought them.
  const turned = await tx.$queryRaw<{ cents: number; backAtStart: boolean; backAtEnd: boolean }[]>`
    SELECT z."makersCents" AS "cents", NOT ${stood(before)} AS "backAtStart", NOT ${stood(month)} AS "backAtEnd"
    FROM "MoneyIn" m JOIN LATERAL (SELECT b."makersCents" FROM "MoneyBack" b WHERE b."moneyInId" = m."id" AND b."period" = ${month} ORDER BY b."turn" DESC LIMIT 1) z ON true
    WHERE m."kind" = 'membership' AND ${REACHED} < ${month}`;
  const leftOut = run
    ? await tx.$queryRaw<{ id: string }[]>`SELECT g."id" FROM "Game" g WHERE NOT EXISTS (SELECT 1 FROM "PoolShare" p WHERE p."period" = ${month} AND p."kind" = 'play' AND p."gameId" = g."id")`
    : await tx.$queryRaw<{ id: string }[]>`SELECT g."id" FROM "Game" g LEFT JOIN "MoneyLeaving" l ON l."userId" = g."makerUserId"
        WHERE g."makerUserId" = ${CUSTODIAN} OR l."lastDay" < ${begins}::date`;

  /** The maker a payment counts for. They earned it when they were still here on the day it was paid, or was split. */
  function broughtBy({ userId, rules, at, laterUntil, stands, startedAt, broughtBy: maker, lastDay, firstPaidAt }: Reached, months: number) {
    const earned = laterUntil ? addDays(dayOf(laterUntil), 1) : chicagoDayOf(at.getTime());
    if (!stands || !startedAt || lastDay && dayOf(lastDay) < earned) return null;
    return bringerOf({ userId, starts: [{ startedAt, broughtBy: maker }], firstPaidAt }, at, months);
  }
  const hours = Map.groupBy(longPlay, ({ id }) => id);
  return {
    poolCents: run ? run.poolCents : -(holds._sum.amount ?? 0n),
    payments: reached.map(paid => {
      const { fanPercent, fanMonths } = RULES.find(({ number }) => number === paid.rules)!;
      return {
        id: paid.id, userId: paid.userId, cents: BigInt(paid.cents), rules: paid.rules, fanPercent, broughtBy: run ? paid.fanOf : broughtBy(paid, fanMonths),
        ...(paid.laterUntil && { longPlay: (hours.get(paid.id) ?? []).map(({ gameId, seconds }) => ({ gameId, seconds })) }),
      };
    }),
    play, carriedCents: carried?.carryCents ?? 0n,
    cameBackCents: cameBackOf(turned.map(({ cents, ...when }) => ({ poolCents: BigInt(cents), ...when }))) - (fake._sum.amount ?? 0n),
    leftOut: new Set(leftOut.map(({ id }) => id)),
  };
}
