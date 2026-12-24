import { chicagoDayOf } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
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

/** Adds up every finished day that wasn't yet, oldest first, also one nobody played on. A closed month gets no more days. */
export async function rollUpPlay({ now, hasTime }: MoneyDay): Promise<Counted> {
  const db = prisma(), all = nothingYet();
  const closed = await db.ledgerPeriod.findFirst({ where: { state: { not: "open" } }, orderBy: { period: "desc" }, select: { period: true } });
  const days = await daysMissing(db, closed && `${addMonths(toMonth(closed.period), 1)}-01`, chicagoDayOf(now.getTime()));
  all.left = days.length;
  for (const day of days.slice(0, MOST_DAYS)) {
    if (!hasTime()) break;
    if (await inLedger(tx => addUp(tx, day, now))) all.posted++;
    all.left--;
  }
  return all;
}

/**
 * One day. An attentive beat counts the time since the beat before it, 45 seconds at most, as `countedMs` does. Each such part is cut
 * to the day, and two tabs of one game that cover the same moment count it once. A play takes beats for 24 hours, so one that began
 * up to that long before the day can still reach into it. Whoever is on staff plays for Ruken, whatever the play says.
 */
async function addUp(tx: LedgerTx, day: Day, now: Date): Promise<boolean> {
  const begins = startOf(day), ends = startOf(addDays(day, 1)), opened = new Date(begins.getTime() - PLAY_SESSION_LIFE_MS);
  if (await tx.playDayRun.findUnique({ where: { day: new Date(day) } })) return false;
  await tx.$executeRaw`
    WITH beat AS (
      SELECT s."userId", s."gameId", b."attentive", b."receivedAt" AS "till",
        lag(b."receivedAt", 1, s."startedAt") OVER (PARTITION BY s."id" ORDER BY b."receivedAt", b."id") AS "before"
      FROM "PlaySession" s JOIN "PlayBeat" b ON b."sessionId" = s."id"
      WHERE s."basis" = 'member' AND s."startedAt" >= ${opened} AND s."startedAt" < ${ends}
        AND NOT EXISTS (SELECT 1 FROM "StaffAssignment" a WHERE a."userId" = s."userId")
        AND NOT EXISTS (SELECT 1 FROM "StaffMember" t WHERE t."userId" = s."userId" AND t."addedAt" < ${ends} AND (t."endedAt" IS NULL OR t."endedAt" > ${begins}))
    ), part AS (
      SELECT "userId", "gameId", least("till", ${ends}::timestamptz) AS "till",
        greatest("before", "till" - ${LONGEST_COUNTED_GAP_MS}::float8 * interval '1 millisecond', ${begins}::timestamptz) AS "since"
      FROM beat WHERE "attentive"
    ), fresh AS (
      SELECT "userId", "gameId", "till", greatest("since",
        max("till") OVER (PARTITION BY "userId", "gameId" ORDER BY "since", "till" ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING)) AS "since"
      FROM part WHERE "since" < "till"
    ), played AS (
      SELECT "userId", "gameId", floor(extract(epoch FROM sum("till" - "since")))::int AS "seconds" FROM fresh WHERE "since" < "till" GROUP BY "userId", "gameId"
    )
    INSERT INTO "PlayDay" ("id", "day", "userId", "gameId", "seconds")
    SELECT gen_random_uuid()::text, ${day}::date, "userId", "gameId", least("seconds", ${rulesFor(monthOfDay(day)).mostSecondsADay}::int) FROM played WHERE "seconds" > 0`;
  await tx.playDayRun.create({ data: { day: new Date(day), rolledAt: now } });
  return true;
}
