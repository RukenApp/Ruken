import { prisma } from "../../../lib/server/db.ts";
import { Prisma, type LedgerPeriodState } from "../../../lib/server/generated/prisma/client.ts";
import { toMonth, type Day, type Month } from "../calendar.ts";
import type { BookPart, BookParts } from "../went.ts";
import { nextToClose } from "./incoming.ts";
import type { LedgerTx } from "./ledger.ts";
import type { Difference } from "./months.ts";
import { finalProblem, type FinalProblem } from "./statements.ts";

// What the staff money rooms read of the books. Nothing here writes, and nothing says where anyone is paid.

/** What makers are owed, whether or not it is shared out yet. */
const OWED = Prisma.sql`(l."account" LIKE 'studios:%' OR l."account" LIKE 'pool:premium:%' OR l."account" LIKE 'maker:%' OR l."account" LIKE 'held:%')`;
/** Each time a payment was given back. An even turn is a lost dispute that was turned round. */
const LOST = Prisma.sql`b."turn" % 2 = 1`;
/** A payout, a maker's or Ruken's own. Nothing else is paid, whatever its kind: money that is held only moves between two accounts of what makers are owed. */
const PAYOUT = Prisma.sql`(e."kind" = 'transfer' AND e."idempotencyKey" LIKE 'payout:%')`;

/** What some months hold. `disputed` has every dispute that nobody has decided, by the month it began, also those before the first of them. */
export interface Books {
  parts: Map<Month, BookParts>;
  owedCents: number;
  disputed: { month: string; cents: number }[];
}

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
  const parts = new Map(
    months.map(month => [
      month,
      Object.fromEntries(
        rows.filter(({ period }) => period === month).map(({ part, cents }) => [part, cents]),
      ) as BookParts,
    ]),
  );
  return {
    parts,
    owedCents: Number(rows.find(({ part }) => part === "owed")?.cents ?? 0n),
    disputed: rows
      .filter(({ part }) => part === "disputed")
      .map(({ period, cents }) => ({ month: period, cents: Number(cents) })),
  };
}

/** How a month stands, and the day its payday was set for once two people agreed to it. */
export interface MonthStands {
  month: string;
  state: LedgerPeriodState;
  finalAt: Date | null;
  paidOn: Day | null;
}

/** How each of these months stands. One that nothing was ever posted into isn't there. */
export async function monthsAt(months: readonly Month[]): Promise<MonthStands[]> {
  const [rows, runs] = await Promise.all([
    prisma().ledgerPeriod.findMany({
      where: { period: { in: [...months] } },
      orderBy: { period: "asc" },
      select: { period: true, state: true, finalAt: true },
    }),
    prisma().payRun.findMany({
      where: { kind: "makers", period: { in: [...months] }, state: { in: ["approved", "done"] } },
      select: { period: true, startsOn: true },
    }),
  ]);
  return rows.map(({ period, state, finalAt }) => ({
    month: period,
    state,
    finalAt,
    paidOn:
      runs
        .find(run => run.period === period)
        ?.startsOn.toISOString()
        .slice(0, 10) ?? null,
  }));
}

/** Every month that has closed, the newest first. `statements` is how many it has, which is 0 until it is final. */
export async function closedMonths(): Promise<
  { month: Month; state: "closed" | "final"; finalAt: Date | null; statements: number }[]
> {
  const rows = await prisma().ledgerPeriod.findMany({
    where: { state: { not: "open" } },
    orderBy: { period: "desc" },
    select: { period: true, state: true, finalAt: true, _count: { select: { statements: true } } },
  });
  return rows.map(({ period, state, finalAt, _count }) => ({
    month: toMonth(period),
    state: state === "final" ? "final" : "closed",
    finalAt,
    statements: _count.statements,
  }));
}
/** One row of a month's books. A payment or money given back has `paid`, and a line of an entry has `account` and `moved`. In cents. */
export interface BookLine {
  at: Date;
  what: string;
  id: string;
  payment: string | null;
  paid: number | null;
  fee: number | null;
  account: string | null;
  moved: bigint | null;
}
/**
 * All of a month's books: what people paid and were given back, with what the card fee was, and then every line of the journal. The
 * payments are there by themselves because no entry has a fee, and a payment that was all fee has no entry. It has ids and no names.
 * `part` and `row` are only for the order: no two lines are the same in all of it.
 */
const linesOf = (month: Month) => Prisma.sql`(
  SELECT 0 AS "part", i."id" AS "row", i."at", i."kind"::text AS "what", i."sourceId" AS "id", i."paymentId" AS "payment", i."cents" AS "paid", i."feeCents" AS "fee", NULL::text AS "account", NULL::bigint AS "moved"
    FROM "MoneyIn" i WHERE i."period" = ${month}
  UNION ALL SELECT 0, b."id", b."at", b."kind"::text, b."refId", i."paymentId", CASE WHEN ${LOST} THEN -b."cents" ELSE b."cents" END, NULL, NULL, NULL
    FROM "MoneyBack" b JOIN "MoneyIn" i ON i."id" = b."moneyInId" WHERE b."period" = ${month}
  UNION ALL SELECT 1, l."id", e."createdAt", e."kind"::text, e."idempotencyKey", NULL, NULL, NULL, l."account", l."amount"
    FROM "JournalEntry" e JOIN "JournalLine" l ON l."entryId" = e."id" WHERE e."period" = ${month}
) line`;
export const countBooks = async (month: Month) =>
  Number((await prisma().$queryRaw<[{ count: bigint }]>(Prisma.sql`SELECT count(*) FROM ${linesOf(month)}`))[0].count);
/** The same lines, some at a time, so a long month is never all in memory. It is for a final month, because nothing in that changes between two pages. */
export async function* bookPages(month: Month, size = 2_000): AsyncGenerator<BookLine[]> {
  // The moment is kept as the database writes it: a Date has no millionths of a second, and would skip or repeat a line.
  let last: { part: number; moment: string; id: string; account: string | null; row: string } | undefined;
  do {
    const after = last
      ? Prisma.sql`WHERE ("part", "at", "id", coalesce("account", ''), "row") > (${last.part}::int, ${last.moment}::timestamptz, ${last.id}, ${last.account ?? ""}, ${last.row})`
      : Prisma.empty;
    const lines: (BookLine & NonNullable<typeof last>)[] = await prisma().$queryRaw<
      (BookLine & NonNullable<typeof last>)[]
    >(Prisma.sql`
      SELECT *, "at"::text AS "moment" FROM ${linesOf(month)} ${after} ORDER BY "part", "at", "id", coalesce("account", ''), "row" LIMIT ${size}`);
    if (lines.length) yield lines;
    last = lines.length < size ? undefined : lines.at(-1);
  } while (last);
}
/** The month that should have closed by now and hasn't, or null. */
export const monthDue = (now: Date) => nextToClose(prisma(), now);

/** What the newest check of a month wrote down, in cents. It has no payout's id: only the ask keeps those. */
export interface KeptCheck {
  id: string;
  at: Date;
  agrees: boolean;
  differences: Difference[];
  oursCents: number;
  theirsCents: number;
  waitingCents: number;
  waitingBackCents: number;
  goneCents: number;
  backCents: number;
}
export async function lastCheck(month: Month): Promise<KeptCheck | null> {
  const row = await prisma().monthCheck.findFirst({ where: { period: month }, orderBy: { at: "desc" } });
  return (
    row && {
      id: row.id,
      at: row.at,
      agrees: row.agrees,
      differences: row.differences as unknown as Difference[],
      oursCents: Number(row.oursCents),
      theirsCents: Number(row.theirsCents),
      waitingCents: Number(row.waitingCents),
      waitingBackCents: Number(row.waitingBackCents),
      goneCents: Number(row.goneCents),
      backCents: Number(row.backCents),
    }
  );
}

/** Why a month can't go final as it looks now, read without the ledger's turn. It is for a page: the press asks again. */
export const finalLooks = (month: Month, now: Date) => finalProblem(prisma(), month, now);
/**
 * Why nobody may ask for a month to go final on this check, or say yes to that, or null. `changed`: it is final already, or somebody
 * checked it again, so what both people saw isn't the newest any more. Only under the ledger's lock.
 */
export async function finalStops(
  tx: LedgerTx,
  month: Month,
  check: string,
  now: Date,
): Promise<FinalProblem | "changed" | null> {
  const newest = await tx.monthCheck.findFirst({
    where: { period: month },
    orderBy: { at: "desc" },
    select: { id: true },
  });
  if (newest?.id !== check || (await tx.ledgerPeriod.count({ where: { period: month, state: "final" } })))
    return "changed";
  return finalProblem(tx, month, now);
}

/** Who each of these payouts is for and what it is of, in cents. One of Ruken's own is for nobody. */
export const payoutsWith = async (ids: readonly string[]) =>
  (
    await prisma().payout.findMany({
      where: { id: { in: [...ids] } },
      orderBy: { id: "asc" },
      select: { id: true, userId: true, sentCents: true },
    })
  ).map(({ id, userId, sentCents }) => ({ id, userId, cents: sentCents ?? 0 }));

/** Whether anyone ever paid. */
export const anyPaid = async () => !!(await prisma().moneyIn.findFirst({ select: { id: true } }));
