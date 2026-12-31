// How many play a game, and how its clips do in the feed.
import { createHmac } from "node:crypto";
import { CALENDAR_ZONE, type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, placeOf } from "../../../lib/server/rate-limit.ts";
import { ladderFolderOf } from "../ladders.ts";
import { clip, folder } from "./rows.ts";

export async function playerNumbers(gameId: string, start: Date, end: Date, inclusive: boolean) {
  type Summary = {
    ever: boolean;
    played: number;
    newcomers: number;
    ms: number;
    wishlists: number;
    daily: { day: string; people: number }[];
    retention: { days: number; eligible: number; returned: number }[];
  };
  const [row] = await prisma().$queryRaw<Summary[]>`
    WITH eligible AS (
      SELECT id, "userId", "startedAt", ("startedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day,
        min("startedAt") OVER (PARTITION BY "userId") AS first
      FROM "PlaySession" WHERE "gameId" = ${gameId} AND "userId" IS NOT NULL AND basis IN ('member','free_game')
        AND ("startedAt" < ${end} OR (${inclusive} AND "startedAt" = ${end}))
    ), plays AS (
      SELECT * FROM eligible WHERE "startedAt" >= ${start}
    ), people AS (
      SELECT DISTINCT "userId", first, (first AT TIME ZONE ${CALENDAR_ZONE})::date AS joined FROM plays
    ), beats AS (
      SELECT attentive, "receivedAt" - lag("receivedAt", 1, "startedAt")
        OVER (PARTITION BY "sessionId" ORDER BY "receivedAt", b.id) AS gap
      FROM plays s JOIN "PlayBeat" b ON b."sessionId" = s.id
      WHERE "receivedAt" < ${end} OR (${inclusive} AND "receivedAt" = ${end})
    ), daily AS (
      SELECT to_char(day, 'YYYY-MM-DD') AS day, count(DISTINCT "userId") AS people FROM plays GROUP BY day
    ), retention AS (
      SELECT days, count(*) AS eligible, count(r."userId") AS returned
      FROM people p CROSS JOIN (VALUES (1),(7),(30)) AS offsets(days)
      LEFT JOIN (SELECT DISTINCT "userId", day FROM plays) r
        ON r."userId" = p."userId" AND r.day = joined + days
      WHERE first >= ${start} AND joined + days <= (${end}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
      GROUP BY days
    )
    SELECT EXISTS (SELECT FROM eligible) AS ever, count(*)::int AS played,
      count(*) FILTER (WHERE first >= ${start})::int AS newcomers,
      (SELECT coalesce(sum(least(45000, greatest(0, extract(epoch FROM gap) * 1000))), 0)::float8
        FROM beats WHERE attentive) AS ms,
      (SELECT count(*)::int FROM "Wishlist" w JOIN "Game" g ON g.id = w."gameId"
        WHERE w."gameId" = ${gameId} AND w."userId" <> g."makerUserId" AND "addedAt" >= ${start}
        AND ("addedAt" < ${end} OR (${inclusive} AND "addedAt" = ${end}))) AS wishlists,
      (SELECT coalesce(json_agg(daily ORDER BY day), '[]') FROM daily) AS daily,
      (SELECT coalesce(json_agg(retention), '[]') FROM retention) AS retention
    FROM people`;
  return row!;
}

/**
 * Whether a person can play a version of a game: the live one, or one that waits for a check and was copied whole. Whoever calls
 * holds the game. An extra or an achievement is sent, and let in, only while this is so.
 */
export async function hasPlayable(tx: Prisma.TransactionClient, id: string) {
  const waiting = { pendingPullId: { not: null }, pendingSince: { not: null }, pullProblem: null };
  return !!(await tx.game.count({ where: { id, OR: [{ livePullId: { not: null } }, waiting] } }));
}

/** How many people played each of these games since a moment, counted as Numbers does, and how many have it on their wishlist. */
export async function gameCounts(ids: string[], since: Date) {
  if (!ids.length) return new Map<string, { played: number; wished: number }>();
  const rows = await prisma().$queryRaw<{ id: string; played: number; wished: number }[]>`
    SELECT g.id,
      (SELECT count(DISTINCT s."userId")::int FROM "PlaySession" s
        WHERE s."gameId" = g.id AND s."userId" IS NOT NULL AND s.basis IN ('member','free_game') AND s."startedAt" >= ${since}) AS played,
      (SELECT count(*)::int FROM "Wishlist" w WHERE w."gameId" = g.id AND w."userId" <> g."makerUserId") AS wished
    FROM "Game" g WHERE g.id = ANY(${ids}::text[])`;
  return new Map(rows.map(({ id, played, wished }) => [id, { played, wished }]));
}

export interface ClipSeen {
  publicId: string;
  name: string;
  shown: boolean;
  watched: boolean;
  played: boolean;
}
/** Its own bucket, so that watching the feed can't spend anything else someone may do. The address is kept scrambled. */
export function clipCountLimit(
  userId: string | undefined,
  address: () => string,
  secret: string,
  clock: Clock = systemClock,
) {
  const key = userId
    ? "user:" + userId
    : "address:" + createHmac("sha256", secret).update(placeOf(address())).digest("hex");
  return createRateLimiter(prisma(), clock).hit("api:clip-counts:" + key, { max: 60, windowMs: 60_000 });
}
/** Only a clip that is a live game's now has a count, and never by its own maker, or anyone on its studio's team. Rows are taken in one order, so two feeds never wait for each other. */
export async function addClipDays(seen: ClipSeen[], viewerId: string | null, day: string) {
  const sorted = [...seen].sort(
    (a, b) => a.publicId.localeCompare(b.publicId, "en") || a.name.localeCompare(b.name, "en"),
  );
  const list = <K extends keyof ClipSeen>(key: K) => sorted.map(one => one[key]);
  await prisma().$executeRaw`
    INSERT INTO "ClipDay" ("gameId", clip, day, shown, watched, played)
    SELECT g.id, s.name, ${day}::date, s.shown::int, s.watched::int, s.played::int
    FROM unnest(${list("publicId")}::text[], ${list("name")}::text[], ${list("shown")}::boolean[], ${list("watched")}::boolean[], ${list("played")}::boolean[])
      WITH ORDINALITY AS s(game, name, shown, watched, played, n)
    JOIN "Game" g ON g."publicId" = s.game AND g.state = 'live' AND g."makerUserId" IS DISTINCT FROM ${viewerId}
      AND NOT EXISTS (SELECT FROM "StudioMember" m WHERE m."studioId" = g."makerUserId" AND m."userId" = ${viewerId})
    WHERE EXISTS (SELECT FROM "GameClip" c WHERE c."gameId" = g.id AND c."encodedAt" IS NOT NULL
      AND c.key IN ('clips/' || s.game || '/' || s.name || '.mp4', 'clips/' || s.game || '/' || s.name || '.webm', 'clips/' || s.game || '/' || s.name || '.mov'))
    ORDER BY s.n
    ON CONFLICT ("gameId", clip, day) DO UPDATE SET shown = "ClipDay".shown + EXCLUDED.shown,
      watched = "ClipDay".watched + EXCLUDED.watched, played = "ClipDay".played + EXCLUDED.played`;
}
/** Every count of the game's days after `after`, or of all its days, also of clips that are gone, and of each clip it has now. */
export async function clipsWithDays(gameId: string, after: string | null) {
  const [days, clips] = await Promise.all([
    prisma().$queryRaw<{ clip: string; shown: number; watched: number; played: number }[]>`
      SELECT clip, sum(shown)::float8 AS shown, sum(watched)::float8 AS watched, sum(played)::float8 AS played
      FROM "ClipDay" WHERE "gameId" = ${gameId} AND (${after}::date IS NULL OR day > ${after}::date) GROUP BY clip`,
    prisma().gameClip.findMany({
      where: { ...clip.where, gameId },
      orderBy: clip.orderBy,
      select: { key: true, shape: true, position: true },
    }),
  ]);
  const none = { shown: 0, watched: 0, played: 0 },
    total = days.reduce(
      (sum, day) => ({
        shown: sum.shown + day.shown,
        watched: sum.watched + day.watched,
        played: sum.played + day.played,
      }),
      none,
    );
  return {
    total,
    clips: clips.map(({ key, shape, position }) => ({
      shape,
      n: position + 1,
      poster: folder(key) + "poster.jpg",
      ...(days.find(day => ladderFolderOf(key).endsWith(`/${day.clip}/`)) ?? none),
    })),
  };
}

/** Kept once for a play, and only for one that Numbers counts. */
export const keepCame = (sessionId: string, source: string, device: string) => prisma().$executeRaw`
  INSERT INTO "PlayCame" ("sessionId", source, device) SELECT id, ${source}::"CameFrom", ${device}::"PlayedOn"
  FROM "PlaySession" WHERE id = ${sessionId} AND "userId" IS NOT NULL AND basis IN ('member','free_game') ON CONFLICT DO NOTHING`;

export const cameOnTablet = (sessionId: string) =>
  prisma().playCame.updateMany({ where: { sessionId, device: "computer" }, data: { device: "tablet" } });

/** How many plays that began on a clip in the feed lasted 5 minutes, as Time per player counts them. */
export async function longFeedPlays(gameId: string, start: Date, end: Date): Promise<number> {
  const [row] = await prisma().$queryRaw<{ plays: number }[]>`
    WITH beats AS (
      SELECT s.id, b.attentive, b."receivedAt" - lag(b."receivedAt", 1, s."startedAt") OVER (PARTITION BY s.id ORDER BY b."receivedAt", b.id) AS gap
      FROM "PlaySession" s JOIN "PlayCame" c ON c."sessionId" = s.id JOIN "PlayBeat" b ON b."sessionId" = s.id
      WHERE s."gameId" = ${gameId} AND s."startedAt" >= ${start} AND s."startedAt" <= ${end} AND c.source = 'feed' AND s.basis IN ('member','free_game')
    )
    SELECT count(*)::int AS plays FROM (SELECT id FROM beats WHERE attentive GROUP BY id
      HAVING sum(least(45, greatest(0, extract(epoch FROM gap)))) >= 300) long`;
  return row!.plays;
}

/** Each player once, by the first of their plays in these days that says what brought them. */
export const cameGroups = (gameId: string, start: Date, end: Date) => prisma().$queryRaw<
  { what: string; key: string; people: number }[]
>`
  WITH first AS (
    SELECT DISTINCT ON (s."userId") CASE c.source WHEN 'feed_page' THEN 'feed' ELSE c.source::text END AS source, c.device::text AS device, u."countryCode" AS country
    FROM "PlaySession" s JOIN "PlayCame" c ON c."sessionId" = s.id JOIN "User" u ON u.id = s."userId"
    WHERE s."gameId" = ${gameId} AND s."startedAt" >= ${start} AND s."startedAt" <= ${end} AND s.basis IN ('member','free_game')
    ORDER BY s."userId", s."startedAt", s.id
  )
  SELECT what, key, count(*)::int AS people FROM first
    CROSS JOIN LATERAL (VALUES ('source', source), ('device', device), ('country', country)) AS facts(what, key)
  WHERE key IS NOT NULL GROUP BY what, key
  ORDER BY what, CASE WHEN count(*) < 10 THEN 0 ELSE round(count(*) / 10.0) END DESC, key`;

/** Of the people who first played a game like this one between two times, how many came back the day after. Its maker's other games don't count. */
export async function nextDayOfGamesLike(gameId: string, start: Date, end: Date) {
  const [row] = await prisma().$queryRaw<{ games: number; eligible: number; returned: number }[]>`
    WITH alike AS (
      SELECT o.id FROM "Game" g JOIN "Game" o ON o.genres && g.genres AND o.state = 'live' AND o."makerUserId" <> g."makerUserId" WHERE g.id = ${gameId}
    ), days AS (
      SELECT s."gameId", s."userId", (s."startedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day
      FROM "PlaySession" s JOIN alike a ON a.id = s."gameId"
      WHERE s."userId" IS NOT NULL AND s.basis IN ('member','free_game') AND s."startedAt" >= ${start} AND s."startedAt" <= ${end}
      GROUP BY 1, 2, 3
    ), joined AS (
      SELECT "gameId", "userId", min(day) AS day FROM days d WHERE NOT EXISTS (SELECT FROM "PlaySession" p
        WHERE p."gameId" = d."gameId" AND p."userId" = d."userId" AND p.basis IN ('member','free_game') AND p."startedAt" < ${start})
      GROUP BY 1, 2 HAVING min(day) < (${end}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
    )
    SELECT count(DISTINCT j."gameId")::int AS games, count(*)::int AS eligible, count(d.day)::int AS returned
    FROM joined j LEFT JOIN days d ON d."gameId" = j."gameId" AND d."userId" = j."userId" AND d.day = j.day + 1`;
  return row!;
}
