import { prisma } from "../../lib/server/db.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import type { Clock } from "../../lib/clock.ts";

export const reportLimiter = (clock: Clock) => createRateLimiter(prisma(), clock);

/** The achievement a game means by a code, unless its maker never listed it or has retired it. */
export const listedAchievement = (gameId: string, code: string) =>
  prisma().gameAchievement.findFirst({ where: { gameId, code, retired: false }, select: { id: true, title: true } });

/** Whether this is the first time. The unique pair decides, so two reports at once keep one. */
export async function keepAchievement(achievementId: string, userId: string, earnedAt: Date) {
  const { count } = await prisma().playerAchievement.createMany({ data: { achievementId, userId, earnedAt }, skipDuplicates: true });
  return count > 0;
}

export const earnersOf = (achievementId: string) => prisma().playerAchievement.count({ where: { achievementId } });
