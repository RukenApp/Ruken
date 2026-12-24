import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { NOTICE_KEPT_MS, NOTICES_MOST } from "../limits.ts";
import type { CreatorNews } from "../notices.ts";
import { NOTICE_KINDS, type ClipFailed, type NoticeKind, type Why } from "../states.ts";

/** What a creator is told, and the reason with each kind that has one. */
type Told = { kind: "sent_back" | "taken_down"; why: Why } | { kind: "failed"; why: ClipFailed } | { kind: Exclude<NoticeKind, "sent_back" | "taken_down" | "failed">; why?: undefined };
/**
 * Tells a creator what became of a post or of their streams, in the transaction that does it. The first `failed` with `ours` of a day also
 * takes one off that person's five, so whoever fails a clip for a fault of ours has to write it.
 */
export async function tellCreator(tx: Prisma.TransactionClient, userId: string, told: Told & { postId?: string; gameId?: string }, at: Date): Promise<void> {
  await tx.creatorNotice.create({ data: { userId, kind: told.kind, why: told.why ?? null, postId: told.postId ?? null, gameId: told.gameId ?? null, at } });
}

/** A creator's own lines. One of a post that they deleted stays, and names no post any more. */
export async function noticesFor(userId: string, now: Date): Promise<CreatorNews[]> {
  const rows = await prisma().creatorNotice.findMany({
    where: { userId, kind: { in: [...NOTICE_KINDS] }, at: { gt: new Date(now.getTime() - NOTICE_KEPT_MS) } },
    orderBy: [{ at: "desc" }, { id: "desc" }], take: NOTICES_MOST,
    select: {
      id: true, kind: true, why: true, at: true, game: { select: { slug: true, name: true } },
      post: { select: { id: true, state: true, deletedWhileLocked: { select: { postId: true } } } },
    },
  });
  return rows.map(({ post, kind, ...row }) => ({ ...row, kind: kind as NoticeKind, post: post && post.state !== "deleted" && !post.deletedWhileLocked ? post.id : null }));
}
