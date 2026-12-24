import { prisma } from "../../../lib/server/db.ts";
import { Prisma, type LedgerPeriodState } from "../../../lib/server/generated/prisma/client.ts";
import type { Day, Month } from "../calendar.ts";
import type { BookPart, BookParts } from "../went.ts";

// What the staff money rooms read of the books. Nothing here writes, and nothing says where anyone is paid.

/** What makers are owed, whether or not it is shared out yet. */
const OWED = Prisma.sql`(l."account" LIKE 'studios:%' OR l."account" LIKE 'pool:premium:%' OR l."account" LIKE 'maker:%' OR l."account" LIKE 'held:%')`;
/** Each time a payment was given back. An even turn is a lost dispute that was turned round. */
const LOST = Prisma.sql`b."turn" % 2 = 1`;
/** A payout, a maker's or Ruken's own. Nothing else is paid, whatever its kind: money that is held only moves between two accounts of what makers are owed. */
const PAYOUT = Prisma.sql`(e."kind" = 'transfer' AND e."idempotencyKey" LIKE 'payout:%')`;

/** What some months hold. `disputed` has every dispute that nobody has decided, by the month it began, also those before the first of them. */
export interface Books { parts: Map<Month, BookParts>; owedCents: number; disputed: { month: string; cents: number }[] }

/**
 * The parts of each of these months, and what makers are owed now over all of them. One statement reads it all, so a payment that is
 * posted meanwhile is in every part or in none. A payment whose fee was its whole price has no entry, so what was paid is read from
 * `MoneyIn`, which is written with the entry. Each part is read by itself, and `wentOf()` says which of them make up what was paid.
 */
export async function booksOf(months: readonly Month[]): Promise<Books> {
  const wanted = [...months];
  const rows = await prisma().$queryRaw<{ period: string; part: BookPart | "owed"; cents: bigint }[]>(Prisma.sql`
    WITH line AS (
      SELECT e."period", e."kind", e."idempotencyKey" AS "key", l."account", l."amount", ${PAYOUT} AS "payout", ${OWED} AS "owed"
      FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id" WHERE e."period" = ANY(${wanted}::text[])
    ), back AS (
      SELECT b."period", b."cents", b."lostCents", i."feeCents", ${LOST} AS "lost" FROM "MoneyBack" b JOIN "MoneyIn" i ON i."id" = b."moneyInId" WHERE b."period" = ANY(${wanted}::text[])
    )
    SELECT "period", "part", sum("cents")::bigint AS "cents" FROM (
      SELECT "period", CASE
          WHEN "payout" THEN 'paid'
          WHEN "owed" THEN 'makers'
          WHEN "account" = 'tax:owed' THEN 'tax'
          WHEN "account" LIKE 'platform:revenue:%' THEN 'revenue'
          WHEN "account" = 'platform:costs' THEN 'spent'
          WHEN "key" LIKE 'later:%' THEN 'split'
          WHEN "amount" < 0 THEN 'aside'
          ELSE 'freed' END AS "part", CASE WHEN "payout" OR "account" = 'platform:costs' THEN "amount" WHEN "account" = 'membership:later' THEN abs("amount") ELSE -"amount" END AS "cents"
        FROM line WHERE CASE WHEN "payout" THEN "account" LIKE 'maker:%' ELSE "owed" OR "account" IN ('tax:owed', 'platform:costs', 'membership:later') OR "account" LIKE 'platform:revenue:%' END
      UNION ALL SELECT "period", 'charged', "amount" FROM line WHERE "account" = 'platform:costs' AND ("kind" = 'payout_cost' OR "kind" IN ('refund', 'chargeback') AND "key" LIKE '%:fee')
      UNION ALL SELECT "period", 'again', "amount" FROM line WHERE "account" = 'platform:costs' AND "kind" IN ('refund', 'chargeback') AND "key" NOT LIKE '%:fee'
      UNION ALL SELECT "period", 'fixed', -"amount" FROM line WHERE "account" = 'coinflow:held' AND "kind" = 'correction'
      UNION ALL SELECT substr("account", 14), CASE WHEN "amount" > 0 THEN 'onward' ELSE 'brought' END, abs("amount") FROM (
        SELECT l."account", l."amount" FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id" WHERE e."kind" = 'pool_carry' AND l."account" LIKE 'pool:premium:%') carried
        WHERE substr("account", 14) = ANY(${wanted}::text[])
      UNION ALL SELECT i."period", v."part", v."cents" FROM "MoneyIn" i
        CROSS JOIN LATERAL (VALUES (i."kind"::text, i."cents"::bigint), ('fee', i."feeCents"::bigint), ('sold', (i."kind" = 'extra')::int::bigint)) v("part", "cents")
        WHERE i."period" = ANY(${wanted}::text[])
      UNION ALL SELECT "period", v."part", v."cents" FROM back
        CROSS JOIN LATERAL (VALUES (CASE WHEN "lost" THEN 'back' ELSE 'turned' END, "cents"::bigint), ('fee', CASE WHEN "lost" THEN -"feeCents" ELSE "feeCents" END::bigint),
          ('lost', CASE WHEN "lost" THEN "feeCents" ELSE -"feeCents" END::bigint), ('again', CASE WHEN "lost" THEN -"lostCents" ELSE "lostCents" END::bigint)) v("part", "cents")
      UNION ALL SELECT open."period", 'disputed', open."cents" FROM (
        SELECT min(e."period") AS "period", sum(l."amount") AS "cents" FROM "JournalLine" l JOIN "JournalEntry" e ON e."id" = l."entryId"
          WHERE l."account" = 'bank:disputed' GROUP BY split_part(e."idempotencyKey", ':', 2) HAVING sum(l."amount") <> 0) open
      UNION ALL SELECT '', 'owed', -l."amount" FROM "JournalLine" l WHERE ${OWED}
    ) read GROUP BY 1, 2`);
  const parts = new Map(months.map(month => [month, Object.fromEntries(rows.filter(({ period }) => period === month).map(({ part, cents }) => [part, cents])) as BookParts]));
  return { parts, owedCents: Number(rows.find(({ part }) => part === "owed")?.cents ?? 0n),
    disputed: rows.filter(({ part }) => part === "disputed").map(({ period, cents }) => ({ month: period, cents: Number(cents) })) };
}

/** How a month stands, and the day its payday was set for once two people agreed to it. */
export interface MonthStands { month: string; state: LedgerPeriodState; finalAt: Date | null; paidOn: Day | null }

/** How each of these months stands. One that nothing was ever posted into isn't there. */
export async function monthsAt(months: readonly Month[]): Promise<MonthStands[]> {
  const [rows, runs] = await Promise.all([
    prisma().ledgerPeriod.findMany({ where: { period: { in: [...months] } }, orderBy: { period: "asc" }, select: { period: true, state: true, finalAt: true } }),
    prisma().payRun.findMany({ where: { kind: "makers", period: { in: [...months] }, state: { in: ["approved", "done"] } }, select: { period: true, startsOn: true } }),
  ]);
  return rows.map(({ period, state, finalAt }) =>
    ({ month: period, state, finalAt, paidOn: runs.find(run => run.period === period)?.startsOn.toISOString().slice(0, 10) ?? null }));
}

/** Whether anyone ever paid. */
export const anyPaid = async () => !!await prisma().moneyIn.findFirst({ select: { id: true } });
