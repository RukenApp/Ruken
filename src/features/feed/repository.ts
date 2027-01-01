import { isTheirs, type Team } from "../accounts/accounts.ts";
import { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { escapeLike, type Candidate } from "./search.ts";
import { apartSql, apartOf, notApart, type Askers } from "../people/people.ts";
import { chicagoDayOf, CALENDAR_ZONE, systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Counts, EncodedClip, FeedRepository, ListedGame, Maker, PlayDayRow } from "./ports.ts";

// V1 play/time.ts: only sessions started at most one day before the window can still send beats.
const PLAY_SESSION_LIFE_MS = 24 * 60 * 60 * 1000;

async function discovery(viewerId: Askers, ids: string[]) {
  const [{ muted }, rows] = await Promise.all([
    apartOf(viewerId),
    prisma().user.findMany({
      where: { id: { in: ids }, status: "active", ...notApart(viewerId) },
      select: { id: true },
    }),
  ]);
  return { allowed: new Set(rows.map(row => row.id)), muted };
}

const memberRule = { max: 30, windowMs: 60_000 };

/** `pulse` says whether a game may show how many play it. While it may not, no read names the table of the makers' switches, so the feed works without it. */
export function feedRepository(
  clock: Clock = systemClock,
  pulse: () => boolean = () => false,
  /** Who uses Ruken as the studio that reads. Their blocks and mutes hold as well. */ personId?: string,
): FeedRepository & {
  discovery: (viewerId: string | null, ids: string[]) => ReturnType<typeof discovery>;
  members: (
    viewerId: string,
    wanted: string,
    address: string,
    omit: string[],
    muted: string[],
  ) => Promise<Candidate[] | null>;
  grownMakers: (userIds: readonly string[]) => Promise<string[]>;
} {
  const db = prisma();
  const both = (viewerId: string | null): Askers => (viewerId && personId ? [viewerId, personId] : viewerId);

  async function games(slugs: readonly string[] | null, soon = false): Promise<ListedGame[]> {
    const now = new Date(clock.epochMs());
    const wanted = slugs && [...slugs];
    type Row = Omit<ListedGame, "clips"> & { clips: (EncodedClip & { shape: "upright" | "wide" })[] | null };
    const shows = pulse() ? Prisma.sql`EXISTS (SELECT FROM "GamePulse" n WHERE n."gameId" = g.id)` : Prisma.sql`false`;
    const rows = await db.$queryRaw<Row[]>(Prisma.sql`
      SELECT g.id, g."publicId", g.slug, g.name, g."oneLine", g."makerUserId", g."ageRating"::text,
        g.genres || g.moods AS kinds,
        COALESCE((
          SELECT MIN(COALESCE(d."wentOutAt", r."decidedAt"))
          FROM "GameReview" r
          LEFT JOIN "DecisionDay" d ON d.day = r."goesOutOn"
          WHERE r."gameId" = g.id AND r.decision = 'accepted'
            AND (r."goesOutOn" IS NULL OR EXISTS (
              SELECT 1 FROM "DecisionOutcome" o WHERE o."reviewId" = r.id AND o.result = 'applied'
            ))
        ), p."createdAt") AT TIME ZONE 'UTC' AS "liveSince",
        ${shows} AS pulse,
        (SELECT jsonb_agg(jsonb_build_object('id', c.id, 'key', c.key, 'shape', c.shape, 'ladder', c.ladder)
                          ORDER BY c.position, c.id)
         FROM "GameClip" c WHERE c."gameId" = g.id AND c."encodedAt" IS NOT NULL
           AND cardinality(c.ladder) > 0) AS clips
      FROM "Game" g JOIN "GamePull" p ON p.id = g."livePullId"
      WHERE g.state = 'live' AND g."ageRating" IS NOT NULL AND g."oneLine" IS NOT NULL
        AND CASE WHEN ${soon} THEN g."releasedAt" > ${now}
                 ELSE (g."releasedAt" IS NULL OR g."releasedAt" <= ${now}) END
        AND (${wanted}::text[] IS NULL OR g.slug = ANY(${wanted}::text[]))
      ORDER BY g.id`);
    return rows.map(({ clips, ...game }) => {
      const byShape: ListedGame["clips"] = { upright: [], wide: [] };
      for (const { shape, ...clip } of clips ?? []) byShape[shape].push(clip);
      return { ...game, clips: byShape };
    });
  }

  async function makersOf(userIds: readonly string[]) {
    const rows = await db.$queryRaw<(Maker & { userId: string })[]>`
      SELECT p."userId", p.handle, p.name, p.listed,
        CASE WHEN p.listed AND u."adultOn" <= (${new Date(clock.epochMs())}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
          THEN p."photoKey" END AS "photoKey"
      FROM "MakerPage" p JOIN "User" u ON u.id = p."userId"
      WHERE p."userId" = ANY(${[...userIds]}::text[])`;
    return new Map(rows.map(({ userId, ...maker }) => [userId, maker]));
  }

  /** The handles of those whose page anyone can open. */
  async function grownMakers(userIds: readonly string[]) {
    const running = await unpausedAmong(userIds);
    const rows = await db.makerPage.findMany({
      where: {
        userId: { in: [...running] },
        listed: true,
        user: { adultOn: { lte: new Date(chicagoDayOf(clock.epochMs())) } },
      },
      select: { handle: true },
      orderBy: { handle: "asc" },
    });
    return rows.map(row => row.handle);
  }

  // A pause leaves the account's status `active`: only its hold says so. A hold with no end is a ban.
  async function unpausedAmong(userIds: readonly string[]) {
    const running = { liftedAt: null, OR: [{ until: null }, { until: { gt: new Date(clock.epochMs()) } }] };
    const rows = await db.user.findMany({
      where: { id: { in: [...userIds] }, status: "active", holds: { none: running } },
      select: { id: true },
    });
    return new Set(rows.map(row => row.id));
  }

  async function markCounts(gameIds: readonly string[]) {
    const rows = await db.$queryRaw<(Counts & { gameId: string })[]>`
      SELECT "gameId", count(*) FILTER (WHERE kind = 'like')::int AS likes,
        count(*) FILTER (WHERE kind = 'save')::int AS saves,
        count(*) FILTER (WHERE kind = 'repost')::int AS reposts
      FROM "GameMark" WHERE "gameId" = ANY(${[...gameIds]}) GROUP BY "gameId"`;
    return new Map(rows.map(({ gameId, ...counts }) => [gameId, counts]));
  }

  async function memberBeatsByGame(since: Date, now: Date): Promise<Map<string, number>> {
    const earliestStart = new Date(since.getTime() - PLAY_SESSION_LIFE_MS);
    const rows = await db.$queryRaw<{ gameId: string; beats: bigint }[]>`
      SELECT s."gameId", COUNT(*) AS beats
      FROM "PlaySession" s
      JOIN "PlayBeat" b ON b."sessionId" = s.id
      WHERE s.basis = 'member'
        AND s."startedAt" >= ${earliestStart}
        AND s."startedAt" <= ${now}
        AND b.attentive
        AND b."receivedAt" >= ${since}
        AND b."receivedAt" <= ${now}
      GROUP BY s."gameId"`;
    return new Map(rows.map(row => [row.gameId, Number(row.beats)]));
  }

  async function playDays(since: Date, now: Date, gameIds: readonly string[], userId?: string): Promise<PlayDayRow[]> {
    if (gameIds.length === 0) return [];
    const earliestStart = new Date(since.getTime() - PLAY_SESSION_LIFE_MS);
    const rows = await db.$queryRaw<
      { userId: string; gameId: string; day: string; beats: bigint; basis: PlayDayRow["basis"] }[]
    >`
      SELECT "userId", "gameId", basis, to_char(day, 'YYYY-MM-DD') AS day, COUNT(*) AS beats
      FROM (
        SELECT s."userId", s."gameId", s.basis::text AS basis,
          (b."receivedAt" AT TIME ZONE ${CALENDAR_ZONE})::date AS day
        FROM "PlaySession" s
        JOIN "PlayBeat" b ON b."sessionId" = s.id
        JOIN "User" u ON u.id = s."userId"
        WHERE s.basis::text IN ('member', 'free_game')
          AND u."adultOn" <= (${now}::timestamptz AT TIME ZONE ${CALENDAR_ZONE})::date
          AND u."feedPersonal"
          AND (u."feedResetAt" IS NULL OR b."receivedAt" > u."feedResetAt")
          AND s."gameId" = ANY(${[...gameIds]})
          AND (${userId ?? null}::text IS NULL OR s."userId" = ${userId ?? null}::text)
          AND s."startedAt" >= ${earliestStart}
          AND s."startedAt" <= ${now}
          AND b.attentive
          AND b."receivedAt" >= ${since}
          AND b."receivedAt" <= ${now}
      ) beat
      GROUP BY "userId", "gameId", basis, day`;
    return rows.map(row => ({
      userId: row.userId,
      gameId: row.gameId,
      day: row.day,
      beats: Number(row.beats),
      basis: row.basis,
    }));
  }

  return {
    async members(viewerId, wanted, address, omit, muted) {
      const limit = await createRateLimiter(db, clock).hit("api:search:members:" + viewerId, memberRule);
      if (!limit.allowed) return null;
      const prefix = escapeLike(wanted) + "%";
      const adult = Prisma.sql`COALESCE(u."adultOn" <= ${chicagoDayOf(clock.epochMs())}::date, false)`;
      return db.$queryRaw<Candidate[]>(Prisma.sql`
        SELECT p.handle, p.name, ${adult} AS adult,
          CASE WHEN ${adult} THEN p."photoKey" END AS "photoKey",
          EXISTS (SELECT FROM "MakerFollow" f WHERE f."makerId" = u.id AND f."followerId" = ${viewerId}) AS following
        FROM "MakerPage" p JOIN "User" u ON u.id = p."userId"
        WHERE p.listed AND u.status = 'active' AND u.id NOT IN (${viewerId}, 'ruken-custodian')
          AND ${apartSql(both(viewerId), Prisma.sql`u.id`)}
          AND u.id <> ALL(${muted}::text[]) AND p.handle <> ALL(${omit}::text[])
          AND (p.handle = ${address} OR (${adult} AND
            (p.handle LIKE ${prefix} OR lower(p.name) LIKE ${prefix} OR lower(p.name) LIKE ${"% " + prefix})))
        ORDER BY (p.handle = ${address}) DESC, p.handle LIMIT 200`);
    },
    discovery: (viewerId, ids) => discovery(both(viewerId), ids),
    soonGames: () => games(null, true),
    liveGames: () => games(null),
    liveGameBySlug: async slug => (await games([slug]))[0] ?? null,
    liveGamesBySlug: slugs => games(slugs),
    makersOf,
    grownMakers,
    unpausedAmong,
    markCounts,
    memberBeatsByGame,
    playDays,
  };
}

// Read only the viewer's button state, in one batch for the page's unreleased games.
export async function earlyButtons(ids: string[], viewer: { userId: string; teams?: readonly Team[] }) {
  const { userId } = viewer;
  const rows = await prisma().game.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      makerUserId: true,
      wishlist: { where: { userId }, select: { id: true } },
      playtesters: { where: { userId, state: "in" }, select: { id: true } },
    },
  });
  return new Map(
    rows.map(row => [
      row.id,
      {
        own: isTheirs(viewer, row.makerUserId),
        testing: !!row.playtesters.length,
        wishlisted: !!row.wishlist.length,
      },
    ]),
  );
}
