import { CALENDAR_ZONE, chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { addDays, addMonths, closesOn, finalFrom, startOf, toMonth, type Day, type Month } from "../calendar.ts";
import { bringerOf, cameBackOf, type PoolMonth } from "../month.ts";
import { RULES } from "../rules.ts";
import { CUSTODIAN, doesNotFit, notOlder, nothingYet, UNPOSTED, type Counted, type MoneyDay } from "./incoming.ts";
import { ENTRY_KEYS, inLedger, type LedgerTx } from "./ledger.ts";
import { daysMissing } from "./play-days.ts";

// A month closes, and what its pool is shared by. A closed month is never opened again and nothing is dated into it any more, so what
// is read here for a closed month stays the same from its check until it is final.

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
