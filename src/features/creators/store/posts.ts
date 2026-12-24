import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { lookedAtNow } from "../../record/record.ts";
import { notBuilt } from "../not-built.ts";
import type { PostState } from "../ports.ts";
import { clipIdOf, type Why } from "../states.ts";

/**
 * Puts a locked post where `afterLock()` says, and answers that, or null when it isn't locked any more. `rest` is what its look said without the
 * harm. `childsafety` calls it once the Owner says that it isn't harm, and nobody else does. Unit A7.
 */
export const fromLock: (tx: Prisma.TransactionClient, postId: string, rest: { to: "shown" } | { to: "sent_back"; why: Why }, now: Date) =>
  Promise<PostState | null> = notBuilt;

type Tx = Prisma.TransactionClient;
/** The number of the clip that is here, of a post of theirs that takes a file now. It holds the post, so nothing sends, locks or deletes it meanwhile. */
async function takesFile(tx: Tx, userId: string, postId: string) {
  const [post] = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "CreatorPost" WHERE "id" = ${postId} AND "creatorUserId" = ${userId}
    AND "kind" = 'clip' AND "state" IN ('draft', 'sent_back', 'failed') FOR NO KEY UPDATE`;
  return post ? tx.fanClip.findUnique({ where: { postId }, select: { round: true } }) : null;
}

/** The number of an upload that starts now, which no other gets. Null when there is no such post of theirs that takes a file. */
export const startUpload = (userId: string, postId: string) => prisma().$transaction(async tx => {
  if (!await takesFile(tx, userId, postId)) return null;
  const { uploads } = await tx.fanClip.update({ where: { postId }, data: { uploads: { increment: 1 } }, select: { uploads: true } });
  return uploads;
});

/**
 * Puts a file that is whole in its post, over one that began earlier. Null when the post takes none any more, or has one that began later, and then
 * nothing changes. `before` is the number of the clip whose place it takes, or 0, and `looked` says that our AI looks at that one right now.
 */
export const keepUpload = (userId: string, postId: string, { round, type, bytes }: { round: number; type: string; bytes: number }, now: Date) =>
  prisma().$transaction(async tx => {
    const before = (await takesFile(tx, userId, postId))?.round;
    if (before === undefined || before >= round) return null;
    await tx.fanClip.update({ where: { postId }, data: { round, type, bytes, cameAt: now,
      failed: null, width: null, height: null, durationMs: null, sizes: [], encodedAt: null, tries: 0 } });
    return { before, looked: (await lookedAtNow(tx, userId, ["fan_clip"], now)).has(clipIdOf(postId, before)) };
  });
