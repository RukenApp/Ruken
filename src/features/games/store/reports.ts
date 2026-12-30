// Reports about a game.
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import type { Viewer } from "../../accounts/accounts.ts";
import { visibleAges } from "../page.ts";
import type { ReportInput } from "../reports.ts";

export function reportRepository(clock: Clock, db = prisma()) {
  return {
    limiter: createRateLimiter(db, clock),
    visibleGame: (slug: string, viewer: Viewer) =>
      db.game.findFirst({
        where: { slug, state: "live", livePullId: { not: null }, ageRating: { in: visibleAges(viewer) } },
        select: { id: true, makerUserId: true },
      }),
    mine: (userId: string, gameId: string) =>
      db.gameReport.findUnique({
        where: { userId_gameId: { userId, gameId } },
        select: { reason: true, note: true },
      }),
    async save(userId: string, gameId: string, input: ReportInput, changedAt: Date) {
      const data = { ...input, changedAt };
      const made = await db.gameReport.createMany({
        data: [{ userId, gameId, madeAt: changedAt, ...data }],
        skipDuplicates: true,
      });
      if (made.count) return "made" as const;
      await db.gameReport.update({ where: { userId_gameId: { userId, gameId } }, data });
      return "changed" as const;
    },
    async withdraw(userId: string, gameId: string) {
      await db.gameReport.deleteMany({ where: { userId, gameId } });
    },
    forReview: () =>
      db.gameReport.findMany({
        orderBy: { changedAt: "desc" },
        select: {
          reason: true,
          note: true,
          changedAt: true,
          game: { select: { id: true, slug: true, name: true, state: true } },
        },
      }),
  };
}
