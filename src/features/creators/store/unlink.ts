import { prisma } from "../../../lib/server/db.ts";
import type { Place } from "../ports.ts";

/** Hold posts before their streams and the channel last, in the same order as a report. */
export const unlink = (userId: string, place: Place, at: Date) => prisma().$transaction(async tx => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`fan-clips:${userId}`}, 0))`;
  const channel = await tx.creatorChannel.findFirst({ where: { userId, place, unlinkedAt: null }, select: { id: true } });
  if (!channel) return false;
  const posts = await tx.$queryRaw<{ id: string; state: "live" | "locked" }[]>`
    SELECT p.id, p.state FROM "CreatorPost" p JOIN "LiveStream" s ON s."postId" = p.id
    WHERE s."channelId" = ${channel.id} AND p.state IN ('live', 'locked')
    ORDER BY p.id FOR UPDATE OF p`;
  for (const { id, state } of posts) {
    if (state === "locked") {
      await tx.lockedPostDeleted.createMany({ data: [{ postId: id, at }], skipDuplicates: true });
    } else {
      await tx.creatorPost.update({ where: { id }, data: { state: "ended" } });
      await tx.liveStream.update({ where: { postId: id }, data: { endedAt: at, title: null, watching: null } });
    }
  }
  const { count } = await tx.creatorChannel.updateMany({
    where: { id: channel.id, userId, unlinkedAt: null }, data: { unlinkedAt: at, askedAt: null, goneAt: null, answer: null },
  });
  return count === 1;
});
