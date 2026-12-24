import { prisma } from "../../../lib/server/db.ts";
import { Prisma, type LedgerPeriodState } from "../../../lib/server/generated/prisma/client.ts";
import type { Day, Month } from "../calendar.ts";
import type { BookPart, BookParts } from "../went.ts";

// What the staff money rooms read of the books. Nothing here writes, and nothing says where anyone is paid.

/** What makers are owed, whether or not it is shared out yet. */
const OWED = Prisma.sql`(l."account" LIKE 'studios:%' OR l."account" LIKE 'pool:premium:%' OR l."account" LIKE 'maker:%' OR l."account" LIKE 'held:%')`;
/** Each time a payment was given back. An even turn is a lost dispute that was turned round, so it counts the other way. */
const TURNED = Prisma.sql`CASE WHEN b."turn" % 2 = 1 THEN 1 ELSE -1 END`;

/**
 * The parts of each of these months, and what makers are owed now over all of them. One statement reads it all, so a payment that is
 * posted meanwhile is in every part or in none. A payment whose fee was its whole price has no entry, so what was paid is read from
 * `MoneyIn`, which is written with the entry.
 */
export async function booksOf(months: readonly Month[]): Promise<{ parts: Map<Month, BookParts>; owedCents: number }> {
  const wanted = [...months];
  const rows = await prisma().$queryRaw<{ period: string; part: BookPart | "owed"; cents: bigint }[]>(Prisma.sql`
    SELECT "period", "part", sum("cents")::bigint AS "cents" FROM (
      SELECT e."period", CASE
          WHEN e."kind" = 'transfer' THEN 'paid'
          WHEN l."account" = 'tax:owed' THEN 'tax'
          WHEN l."account" = 'membership:later' THEN 'later'
          WHEN l."account" = 'platform:costs' THEN 'costs'
          WHEN l."account" LIKE 'platform:revenue:%' THEN 'ruken'
          WHEN ${OWED} THEN 'makers'
          ELSE 'cash' END AS "part", l."amount" AS "cents"
        FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id"
        WHERE e."period" = ANY(${wanted}::text[]) AND (e."kind" <> 'transfer' OR l."account" LIKE 'maker:%')
      UNION ALL SELECT i."period", v."part", v."cents" FROM "MoneyIn" i
        CROSS JOIN LATERAL (VALUES (i."kind"::text, i."cents"::bigint), ('fee', i."feeCents"::bigint), ('sold', (i."kind" = 'extra')::int::bigint)) v("part", "cents")
        WHERE i."period" = ANY(${wanted}::text[])
      UNION ALL SELECT b."period", v."part", v."cents" * ${TURNED} FROM "MoneyBack" b JOIN "MoneyIn" i ON i."id" = b."moneyInId"
        CROSS JOIN LATERAL (VALUES ('back', b."cents"::bigint), ('fee', -i."feeCents"::bigint)) v("part", "cents")
        WHERE b."period" = ANY(${wanted}::text[])
      UNION ALL SELECT open."period", 'disputed', open."cents" FROM (
        SELECT min(e."period") AS "period", sum(l."amount") AS "cents" FROM "JournalLine" l JOIN "JournalEntry" e ON e."id" = l."entryId"
          WHERE l."account" = 'bank:disputed' GROUP BY split_part(e."idempotencyKey", ':', 2)) open
        WHERE open."period" = ANY(${wanted}::text[])
      UNION ALL SELECT '', 'owed', -l."amount" FROM "JournalLine" l WHERE ${OWED}
    ) read GROUP BY 1, 2`);
  const parts = new Map(months.map(month => [month, Object.fromEntries(rows.filter(({ period }) => period === month).map(({ part, cents }) => [part, cents])) as BookParts]));
  return { parts, owedCents: Number(rows.find(({ part }) => part === "owed")?.cents ?? 0n) };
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
