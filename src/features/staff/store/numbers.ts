import { CALENDAR_ZONE } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { NumbersView } from "../rooms/numbers.browser.ts";

// How Ruken as a whole is doing, for the Owner's Numbers: totals only, of rows other features keep already, so nobody is in it and
// nothing new is kept. A play counts as it does in a maker's Numbers: signed in, and not a maker's own or staff's.

export async function rukenTotals(now: Date): Promise<NumbersView> {
  const [row] = await prisma().$queryRaw<{ totals: NumbersView }[]>`
    WITH plays AS (
      SELECT id, "userId", "startedAt", ("startedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day,
        ${now}::timestamptz - "startedAt" AS ago
      FROM "PlaySession" WHERE "userId" IS NOT NULL AND basis IN ('member','free_game') AND "startedAt" <= ${now}
    ), people AS (
      SELECT ${now}::timestamptz - "createdAt" AS ago, "waitingSince" IS NOT NULL AS waits
      FROM "User" WHERE status = 'active' AND "createdAt" <= ${now}
    ), firsts AS (
      SELECT "userId", min(day) AS day FROM plays GROUP BY 1 HAVING max(ago) <= interval '90 days'
    ), back AS (
      SELECT days, count(f.day)::int AS "of",
        count(*) FILTER (WHERE EXISTS (SELECT FROM plays p WHERE p."userId" = f."userId" AND p.day = f.day + days))::int AS came
      FROM (VALUES (1),(7),(30)) AS after(days)
      LEFT JOIN firsts f ON f.day + days <= (${now}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
      GROUP BY days
    ), gaps AS (
      SELECT b.attentive, p."userId", p.day, b."receivedAt" - lag(b."receivedAt", 1, p."startedAt")
        OVER (PARTITION BY p.id ORDER BY b."receivedAt", b.id) AS gap
      FROM plays p JOIN "PlayBeat" b ON b."sessionId" = p.id WHERE p.ago < interval '28 days'
    ), weeks AS (
      SELECT n, to_char((${now}::timestamptz - (n + 1) * interval '7 days') AT TIME ZONE ${CALENDAR_ZONE}, 'YYYY-MM-DD') AS "from",
        (SELECT count(*)::int FROM people WHERE ago >= n * interval '7 days' AND ago < (n + 1) * interval '7 days') AS joined,
        (SELECT count(DISTINCT "userId")::int FROM plays WHERE ago >= n * interval '7 days' AND ago < (n + 1) * interval '7 days') AS players,
        (SELECT count(*)::int FROM plays WHERE ago >= n * interval '7 days' AND ago < (n + 1) * interval '7 days') AS plays
      FROM generate_series(0, 7) AS n
    )
    SELECT json_build_object(
      'players', (SELECT json_build_object(
        'day', count(DISTINCT "userId") FILTER (WHERE ago < interval '1 day'),
        'week', count(DISTINCT "userId") FILTER (WHERE ago < interval '7 days'),
        'month', count(DISTINCT "userId") FILTER (WHERE ago < interval '28 days'),
        'monthBefore', count(DISTINCT "userId") FILTER (WHERE ago >= interval '28 days' AND ago < interval '56 days')) FROM plays),
      'joined', (SELECT json_build_object(
        'week', count(*) FILTER (WHERE ago < interval '7 days'),
        'month', count(*) FILTER (WHERE ago < interval '28 days'),
        'monthBefore', count(*) FILTER (WHERE ago >= interval '28 days' AND ago < interval '56 days'),
        'all', count(*), 'waiting', count(*) FILTER (WHERE waits)) FROM people),
      'back', (SELECT json_agg(back ORDER BY days) FROM back),
      'minutes', (SELECT round((sum(least(45, greatest(0, extract(epoch FROM gap)))) FILTER (WHERE attentive) / 60
        / nullif(count(DISTINCT ("userId", day)), 0))::numeric, 1)::float8 FROM gaps),
      'clips', (SELECT json_build_object('shown', coalesce(sum(shown), 0), 'watched', coalesce(sum(watched), 0),
        'tapped', coalesce(sum(played), 0)) FROM "ClipDay" WHERE day > (${now}::timestamptz - interval '28 days')::date),
      'games', (SELECT json_build_object('live', count(*), 'makers', count(DISTINCT "makerUserId"),
        'out', count(*) FILTER (WHERE "releasedAt" > ${now}::timestamptz - interval '28 days'))
        FROM "Game" WHERE state = 'live' AND "livePullId" IS NOT NULL),
      'weeks', (SELECT json_agg(json_build_object('from', "from", 'joined', joined, 'players', players, 'plays', plays) ORDER BY n DESC) FROM weeks)
    ) AS totals`;
  return row!.totals;
}
