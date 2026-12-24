import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock } from "../../lib/clock.ts";
import { ladderFolderOf, visibleAges, testPlayPullId } from "../games/games.ts";
import type { PlayRepository } from "./ports.ts";
import { PLAY_SESSION_LIFE_MS } from "./time.ts";

export const playLimiter = () => createRateLimiter(prisma(), systemClock);

export function playRepository(db = prisma()): PlayRepository {
  return {
    async gameBySlug(slug) {
      const game = await db.game.findUnique({
        where: { slug },
        select: {
          name: true, maker: { select: { name: true, makerPage: { select: { name: true } } } },
          clips: { where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
            select: { shape: true, key: true, ladder: true } },
          id: true, publicId: true, state: true, livePullId: true, ageRating: true, releasedAt: true,
          pendingPullId: true, pendingPull: { select: { gameId: true, connectHosts: true } },
          pulls: { orderBy: [{ pulledAt: "desc" }, { id: "desc" }], take: 1, select: { id: true, connectHosts: true } },
          freeToPlay: true, makerUserId: true, livePull: { select: { gameId: true, connectHosts: true } },
        },
      });
      if (!game || (game.livePull && game.livePull.gameId !== game.id) ||
          (game.pendingPull && game.pendingPull.gameId !== game.id)) return null;
      const { livePull, pendingPull, pendingPullId, pulls, name, maker, clips, ...details } = game;
      const preview = {
        id: game.id, slug, name,
        maker: game.makerUserId === "ruken-custodian" ? "Ruken" : maker.makerPage?.name ?? maker.name,
        clips: clips.map(({ shape, key, ladder }) => {
          const folder = "/media/" + ladderFolderOf(key);
          return { shape, poster: folder + "poster.jpg", src: folder + String(ladder[0]) + ".mp4" };
        }),
      };
      const testPullId = testPlayPullId({ state: game.state, livePullId: game.livePullId, pendingPullId, newestPullId: pulls[0]?.id ?? null });
      return { ...details, preview, testPullId, connectHosts: livePull?.connectHosts ?? [],
        waitingHosts: pendingPull?.connectHosts ?? pulls[0]?.connectHosts };
    },
    reusablePass(owner, through) {
      return db.playPass.findFirst({
        where: { ...owner, expiresAt: { gte: through } },
        orderBy: { expiresAt: "desc" },
        select: { id: true, expiresAt: true },
      });
    },
    async addPass(data) {
      await db.playPass.create({ data });
    },
    async addSession(data) {
      await db.playSession.create({ data });
    },
    session(id) {
      return db.playSession.findUnique({ where: { id }, select: { tokenHash: true, startedAt: true, gameId: true, userId: true, basis: true } });
    },
    appendBeat(data, minimumGapMs) {
      return db.$transaction(async (tx) => {
        // Serialize simultaneous beacons for the same session without updating any history. A game can be open from before
        // its player was suspended, so the same read asks that too, as `heldAt` in accounts does.
        const [session] = await tx.$queryRaw<{ held: boolean }[]>`
          SELECT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId" = s."userId" AND h."liftedAt" IS NULL
            AND (h.until IS NULL OR h.until > ${data.receivedAt})) AS held
          FROM "PlaySession" s WHERE s.id = ${data.sessionId} FOR UPDATE OF s`;
        if (session?.held) return "over";
        const last = await tx.playBeat.findFirst({
          where: { sessionId: data.sessionId }, orderBy: { receivedAt: "desc" }, select: { receivedAt: true },
        });
        if (last && data.receivedAt.getTime() - last.receivedAt.getTime() < minimumGapMs) return "too_soon";
        await tx.playBeat.create({ data });
        return "recorded";
      });
    },
    async reportBroken(viewer, gameId, now) {
      const { userId } = viewer;
      const game = await db.game.findFirst({
        where: { id: gameId, state: "live", ageRating: { in: visibleAges(viewer) }, livePullId: { not: null } }, select: { id: true },
      });
      if (!game) return false;
      const report = { reason: "broken", note: null, changedAt: now } as const;
      await db.gameReport.upsert({
        where: { userId_gameId: { userId, gameId } },
        create: { userId, gameId, madeAt: now, ...report },
        update: report,
      });
      return true;
    },
  };
}

export function playedSessions(userId: string, gameId?: string) {
  return prisma().playSession.findMany({
    where: { userId, gameId, basis: { notIn: ["own_game", "staff"] } },
    select: { gameId: true, basis: true, startedAt: true, beats: { select: { receivedAt: true, attentive: true } } },
    orderBy: [{ startedAt: "desc" }, { id: "desc" }],
  });
}

/**
 * How many people played each of these games between two times, for the games whose maker shows it; the others have no row. Someone
 * with two pages open is one person, and one who looked away, staff, the maker and testers aren't counted. Below `least` it says null, so a
 * small number never leaves the database. The inner two are look-ups for each game and each play, so both go by an index.
 */
export function peoplePlaying(gameIds: readonly string[], { from, to }: { from: Date; to: Date }, least: number) {
  const opened = new Date(from.getTime() - PLAY_SESSION_LIFE_MS);
  return prisma().$queryRaw<{ gameId: string; people: number | null }[]>`
    SELECT p."gameId", CASE WHEN n.people >= ${least}::int THEN n.people END AS people
    FROM "GamePulse" p
    CROSS JOIN LATERAL (
      SELECT count(DISTINCT s."userId")::int AS people
      FROM "PlaySession" s
      CROSS JOIN LATERAL (SELECT 1 FROM "PlayBeat" b
        WHERE b."sessionId" = s.id AND b."receivedAt" > ${from} AND b."receivedAt" <= ${to} AND b.attentive LIMIT 1) here
      WHERE s."gameId" = p."gameId" AND s."startedAt" > ${opened} AND s."startedAt" <= ${to} AND s.basis IN ('member', 'free_game')
    ) n
    WHERE p."gameId" = ANY(${[...gameIds]}::text[])`;
}

/** Shows how many play a game, or stops. The same twice is the same as once. */
export async function setPulse(gameId: string, on: boolean, at: Date) {
  if (on) await prisma().gamePulse.createMany({ data: [{ gameId, at }], skipDuplicates: true });
  else await prisma().gamePulse.deleteMany({ where: { gameId } });
}
