import { chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { LONGEST_COUNTED_GAP_MS, PLAY_SESSION_LIFE_MS } from "../../play/play.ts";
import { addDays, addMonths, monthOfDay, startOf, toMonth, type Day } from "../calendar.ts";
import { rulesFor } from "../rules.ts";
import { nothingYet, type Counted, type MoneyDay } from "./incoming.ts";
import { inLedger, type LedgerTx } from "./ledger.ts";

// Each finished Chicago day's play, added up once into one row for each member and game. A month is shared from these rows, so it
// never reads a play. A beat is stamped by the server's clock, so a day that is over gains none.

/** A run that is behind adds up this many days, so one run stays short. */
const MOST_DAYS = 40;

/** The days before `end` that play wasn't added up for, from `start` on, or from the day of the first membership payment when that is later. */
export async function daysMissing(tx: LedgerTx, start: Day | null, end: Day): Promise<Day[]> {
  const { _min: { paidAt } } = await tx.membershipCharge.aggregate({ _min: { paidAt: true } });
  if (!paidAt) return [];
  const first = chicagoDayOf(paidAt.getTime()), from = start && start > first ? start : first, missing: Day[] = [];
  const done = await tx.playDayRun.findMany({ where: { day: { gte: new Date(from), lt: new Date(end) } }, select: { day: true } });
  const had = new Set(done.map(({ day }) => day.toISOString().slice(0, 10)));
  for (let day = from; day < end; day = addDays(day, 1)) if (!had.has(day)) missing.push(day);
  return missing;
}

/**
 * Adds up every finished day that wasn't yet, oldest first, also one nobody played on. A closed month gets no more days. A day that
 * fails ends the step, which the run then names in `failed`. The days after it wait for the next run, and so does their month.
 */
export async function rollUpPlay({ now, hasTime }: MoneyDay): Promise<Counted> {
  const db = prisma(), all = nothingYet();
  const closed = await db.ledgerPeriod.findFirst({ where: { state: { not: "open" } }, orderBy: { period: "desc" }, select: { period: true } });
  const days = await daysMissing(db, closed && `${addMonths(toMonth(closed.period), 1)}-01`, chicagoDayOf(now.getTime()));
  all.left = days.length;
  for (const day of days.slice(0, MOST_DAYS)) {
    if (!hasTime()) break;
    if (await addUp(day, now)) all.posted++;
    all.left--;
  }
  return all;
}

/**
 * One day. An attentive beat counts the time since the beat before it, 45 seconds at most, as `countedMs` does. Each such part is cut
 * to the day. A moment counts once for a member, whatever they have open: it goes to the part that begins first, then to the earlier
 * beat, and then to the lower game id. So nobody has more hours than the day. A play takes beats for 24 hours, so one that began up to
 * that long before the day can still reach into it. Whoever is on staff plays for Ruken, whatever the play says.
 *
 * It is read before the ledger is locked, as nothing about a finished day changes any more. `OFFSET 0` keeps each game's plays, and
 * each play's beats, a look-up of their own, so both go by an index and no table is read through.
 */
async function addUp(day: Day, now: Date): Promise<boolean> {
  const begins = startOf(day), ends = startOf(addDays(day, 1)), opened = new Date(begins.getTime() - PLAY_SESSION_LIFE_MS);
  // A beat further out counts nothing in the day, and neither does the time before it.
  const from = new Date(begins.getTime() - LONGEST_COUNTED_GAP_MS), to = new Date(ends.getTime() + LONGEST_COUNTED_GAP_MS);
  const played = await prisma().$queryRaw<{ userId: string; gameId: string; seconds: number }[]>(Prisma.sql`
    WITH beat AS (
      SELECT s."userId", g."id" AS "gameId", b."attentive", b."receivedAt" AS "till",
        lag(b."receivedAt", 1, s."startedAt") OVER (PARTITION BY s."id" ORDER BY b."receivedAt", b."id") AS "before"
      FROM "Game" g
      CROSS JOIN LATERAL (SELECT p."id", p."userId", p."startedAt" FROM "PlaySession" p
        WHERE p."gameId" = g."id" AND p."startedAt" >= ${opened} AND p."startedAt" < ${ends} AND p."basis" = 'member' OFFSET 0) s
      CROSS JOIN LATERAL (SELECT q."id", q."receivedAt", q."attentive" FROM "PlayBeat" q
        WHERE q."sessionId" = s."id" AND q."receivedAt" BETWEEN ${from} AND ${to} OFFSET 0) b
      WHERE NOT EXISTS (SELECT 1 FROM "StaffAssignment" a WHERE a."userId" = s."userId")
        AND NOT EXISTS (SELECT 1 FROM "StaffMember" t WHERE t."userId" = s."userId" AND t."addedAt" < ${ends} AND (t."endedAt" IS NULL OR t."endedAt" > ${begins}))
    ), part AS (
      SELECT "userId", "gameId", least("till", ${ends}::timestamptz) AS "till",
        greatest("before", "till" - ${LONGEST_COUNTED_GAP_MS}::float8 * interval '1 millisecond', ${begins}::timestamptz) AS "since"
      FROM beat WHERE "attentive"
    ), fresh AS (
      SELECT "userId", "gameId", "till", greatest("since",
        max("till") OVER (PARTITION BY "userId" ORDER BY "since", "till", "gameId" ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)) AS "since"
      FROM part WHERE "since" < "till"
    ), played AS (
      SELECT "userId", "gameId", floor(extract(epoch FROM sum("till" - "since")))::int AS "seconds" FROM fresh WHERE "since" < "till" GROUP BY "userId", "gameId"
    )
    SELECT "userId", "gameId", least("seconds", ${rulesFor(monthOfDay(day)).mostSecondsADay}::int) AS "seconds" FROM played WHERE "seconds" > 0`);
  return inLedger(async tx => {
    if (await tx.playDayRun.findUnique({ where: { day: new Date(day) } })) return false;
    await tx.$executeRaw`
      INSERT INTO "PlayDay" ("id", "day", "userId", "gameId", "seconds")
      SELECT gen_random_uuid()::text, ${day}::date, r."userId", r."gameId", r."seconds"
      FROM unnest(${played.map(({ userId }) => userId)}::text[], ${played.map(({ gameId }) => gameId)}::text[], ${played.map(({ seconds }) => seconds)}::int[]) r("userId", "gameId", "seconds")`;
    await tx.playDayRun.create({ data: { day: new Date(day), rolledAt: now } });
    return true;
  });
}
