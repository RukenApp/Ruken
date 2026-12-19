import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { systemClock } from "../../lib/clock.ts";
import { ladderFolderOf, visibleAges } from "../games/games.ts";
import type { PlayRepository } from "./ports.ts";

export const playLimiter = () => createRateLimiter(prisma(), systemClock);

export function playRepository(): PlayRepository {
  const db = prisma();
  return {
    async gameBySlug(slug) {
      const game = await db.game.findUnique({
        where: { slug },
        select: {
          name: true, maker: { select: { name: true, makerPage: { select: { name: true } } } },
          clips: { where: { encodedAt: { not: null }, ladder: { isEmpty: false } },
            select: { shape: true, key: true, ladder: true } },
          id: true, publicId: true, state: true, livePullId: true, ageRating: true,
          freeToPlay: true, makerUserId: true, livePull: { select: { gameId: true, connectHosts: true } },
        },
      });
      if (!game || game.livePull?.gameId !== game.id) return null;
      const { livePull, name, maker, clips, ...details } = game;
      const preview = {
        id: game.id, slug, name,
        maker: game.makerUserId === "ruken-custodian" ? "Ruken" : maker.makerPage?.name ?? maker.name,
        clips: clips.map(({ shape, key, ladder }) => {
          const folder = "/media/" + ladderFolderOf(key);
          return { shape, poster: folder + "poster.jpg", src: folder + String(ladder[0]) + ".mp4" };
        }),
      };
      return { ...details, preview, connectHosts: livePull.connectHosts };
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
      return db.playSession.findUnique({ where: { id }, select: { tokenHash: true, startedAt: true } });
    },
    appendBeat(data, minimumGapMs) {
      return db.$transaction(async (tx) => {
        // Serialize simultaneous beacons for the same session without updating any history.
        await tx.$queryRaw`SELECT id FROM "PlaySession" WHERE id = ${data.sessionId} FOR UPDATE`;
        const last = await tx.playBeat.findFirst({
          where: { sessionId: data.sessionId }, orderBy: { receivedAt: "desc" }, select: { receivedAt: true },
        });
        if (last && data.receivedAt.getTime() - last.receivedAt.getTime() < minimumGapMs) return false;
        await tx.playBeat.create({ data });
        return true;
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
