// The wait before an account is deleted: asking for it, changing one's mind, and when it is due.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { wakeLooks } from "../../record/record.ts";
import { dropHelperKeys, stopSends } from "./helpers.ts";
import { type AccountDatabase, isUniqueViolation, lockComputers } from "./rows.ts";

/** The open request (at most one: a partial unique index), if any. */
function openRequest(db: Pick<AccountDatabase, "deletionRequest">, userId: string) {
  return db.deletionRequest.findFirst({
    where: { userId, cancelledAt: null, purgedAt: null },
    select: { purgeAfter: true },
  });
}

type PostTransaction = Pick<AccountDatabase, "$queryRaw" | "$executeRaw">;

// Lock in the same order for a wait, a return and a purge. Keep the ids across cascades. The person's own posts are here
// too: a purge deletes the reports they made and then their posts, and staff who decide on a post hold it and then close its
// reports. A reply is locked after its talk, everywhere. Staff hold the account before the post as well (`holdTold`).
export async function lockPostsOf(tx: PostTransaction, userId: string) {
  const reviews = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "PlayerReview" WHERE id IN (
      SELECT "reviewId" FROM "ReviewVote" WHERE "userId" = ${userId}
      UNION SELECT "reviewId" FROM "ReviewAnswer" WHERE "userId" = ${userId}
      UNION SELECT id FROM "PlayerReview" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  const talks = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Talk" WHERE id IN (
      SELECT "talkId" FROM "TalkLike" WHERE "userId" = ${userId}
      UNION SELECT "talkId" FROM "TalkReply" WHERE "userId" = ${userId}
      UNION SELECT r."talkId" FROM "TalkLike" l JOIN "TalkReply" r ON r.id = l."replyId" WHERE l."userId" = ${userId}
      UNION SELECT id FROM "Talk" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  const replies = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "TalkReply" WHERE id IN (
      SELECT "replyId" FROM "TalkLike" WHERE "userId" = ${userId}
    ) ORDER BY id FOR UPDATE`;
  return { reviews: reviews.map(row => row.id), talks: talks.map(row => row.id), replies: replies.map(row => row.id) };
}

export async function recountPostsOf(
  tx: PostTransaction,
  { reviews, talks, replies }: Awaited<ReturnType<typeof lockPostsOf>>,
) {
  if (reviews.length)
    await tx.$executeRaw`
    UPDATE "PlayerReview" r SET ("yesCount", "noCount") = (
      SELECT count(*) FILTER (WHERE v.helpful), count(*) FILTER (WHERE NOT v.helpful)
      FROM "ReviewVote" v JOIN "User" u ON u.id = v."userId"
      WHERE v."reviewId" = r.id AND u.status = 'active'
    ) WHERE r.id = ANY(${reviews})`;
  if (talks.length)
    await tx.$executeRaw`
    UPDATE "Talk" t SET "likeCount" = (
      SELECT count(*) FROM "TalkLike" l JOIN "User" u ON u.id = l."userId"
      WHERE l."talkId" = t.id AND u.status = 'active'
    ), ("replyCount", "lastReplyAt") = (
      SELECT count(*), max(r."madeAt") FROM "TalkReply" r
      JOIN "User" u ON u.id = r."userId"
      LEFT JOIN "TalkReply" p ON p.id = r."parentId"
      LEFT JOIN "User" writer ON writer.id = p."userId"
      WHERE r."talkId" = t.id AND u.status = 'active' AND r."hiddenAt" IS NULL
        AND (r."parentId" IS NULL OR (writer.status = 'active' AND p."hiddenAt" IS NULL))
    ) WHERE t.id = ANY(${talks})`;
  if (replies.length)
    await tx.$executeRaw`
    UPDATE "TalkReply" r SET "likeCount" = (
      SELECT count(*) FROM "TalkLike" l JOIN "User" u ON u.id = l."userId"
      WHERE l."replyId" = r.id AND u.status = 'active'
    ) WHERE r.id = ANY(${replies})`;
}

export async function beginDeletion(
  prisma: AccountDatabase,
  userId: string,
  keepSessionId: string | null,
  now: number,
  purgeAfter: Date,
) {
  try {
    return await prisma.$transaction(async tx => {
      await lockComputers(tx, userId);
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (
        await tx.user.count({
          where: { id: userId, OR: [{ staffMember: { is: { endedAt: null } } }, { staffAssignments: { some: {} } }] },
        })
      )
        return "staff" as const;
      const open = await openRequest(tx, userId);
      if (open !== null) return { purgeAfter: open.purgeAfter };

      await tx.deletionRequest.create({ data: { userId, requestedAt: new Date(now), purgeAfter } });
      await tx.user.update({ where: { id: userId, status: "active" }, data: { status: "pending_deletion" } });
      await recountPostsOf(tx, await lockPostsOf(tx, userId));
      // Only the requesting session can still reach the undo action.
      await tx.session.deleteMany({
        where: { userId, ...(keepSessionId === null ? {} : { id: { not: keepSessionId } }) },
      });
      // And every computer's key: a key stops working with the sessions.
      await tx.computerKey.deleteMany({ where: { userId } });
      await tx.computerSignIn.deleteMany({ where: { userId } });
      await dropHelperKeys(tx, userId);
      await stopSends(tx, { byId: userId });
      return { purgeAfter };
    });
  } catch (error) {
    // Two requests at the same moment: the partial unique index lets one in. The other answers with the
    // request that won, as a second request after the first would.
    if (isUniqueViolation(error)) {
      const open = await openRequest(prisma, userId);
      if (open !== null) return { purgeAfter: open.purgeAfter };
    }
    throw error;
  }
}

export function cancelDeletion(prisma: AccountDatabase, userId: string, now: Date) {
  return prisma.$transaction(async tx => {
    const cancelled = await tx.deletionRequest.updateMany({
      where: { userId, cancelledAt: null, purgedAt: null, purgeAfter: { gt: now } },
      data: { cancelledAt: now },
    });
    if (cancelled.count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { status: "active" } });
    await recountPostsOf(tx, await lockPostsOf(tx, userId));
    await wakeLooks(tx, userId, now);
    return true;
  });
}

export function dueDeletions(prisma: AccountDatabase, now: Date) {
  return prisma.deletionRequest.findMany({
    where: { cancelledAt: null, purgedAt: null, purgeAfter: { lte: now } },
    select: { id: true, userId: true, requestedAt: true },
  });
}

/**
 * Starts a due purge, and answers false when the request isn't open any more, as when a sign-in undid it just now. From here on
 * a sign-in is too late to undo it, even one that began while the wait still ran: the wait then counts as over from its first moment.
 */
export async function startPurge(tx: Prisma.TransactionClient, id: string, now: Date) {
  return (
    (await tx.$executeRaw`UPDATE "DeletionRequest" SET "purgeAfter" = "requestedAt" + interval '1 millisecond'
    WHERE id = ${id} AND "cancelledAt" IS NULL AND "purgedAt" IS NULL AND "purgeAfter" <= ${now}`) === 1
  );
}
