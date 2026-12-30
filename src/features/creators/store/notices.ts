import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { NOTICE_KEPT_MS, NOTICES_MOST } from "../limits.ts";
import type { CreatorNews } from "../notices.ts";
import { NOTICE_KINDS, type ClipFailed, type NoticeKind, type Why } from "../states.ts";

/** What a creator is told, and the reason with each kind that has one. */
type Told =
  | { kind: "sent_back" | "taken_down"; why: Why }
  | { kind: "failed"; why: ClipFailed }
  | { kind: Exclude<NoticeKind, "sent_back" | "taken_down" | "failed">; why?: undefined };
/**
 * Tells a creator what became of a post or of their streams, in the transaction that does it. The first `failed` with `ours` of a day also
 * takes one off that person's five, so whoever fails a clip for a fault of ours has to write it.
 */
export async function tellCreator(
  tx: Prisma.TransactionClient,
  userId: string,
  told: Told & { postId?: string; gameId?: string },
  at: Date,
): Promise<void> {
  await tx.creatorNotice.create({
    data: {
      userId,
      kind: told.kind,
      why: told.why ?? null,
      postId: told.postId ?? null,
      gameId: told.gameId ?? null,
      at,
    },
  });
}

/** A creator's own lines. One of a post that they deleted stays, and names no post any more. */
export async function noticesFor(userId: string, now: Date): Promise<CreatorNews[]> {
  // The inbox count runs on every signed-in page. Fetch the game and deletion state in the same trip.
  return prisma().$queryRaw<CreatorNews[]>`
    SELECT n.id, n.kind, n.why, n.at,
      CASE WHEN g.id IS NOT NULL THEN json_build_object('slug', g.slug, 'name', g.name) END AS game,
      CASE WHEN p.state <> 'deleted' AND d."postId" IS NULL THEN p.id END AS post
    FROM "CreatorNotice" n
    LEFT JOIN "Game" g ON g.id = n."gameId"
    LEFT JOIN "CreatorPost" p ON p.id = n."postId"
    LEFT JOIN "LockedPostDeleted" d ON d."postId" = p.id
    WHERE n."userId" = ${userId} AND n.kind = ANY(${[...NOTICE_KINDS]}::text[])
      AND n.at > ${new Date(now.getTime() - NOTICE_KEPT_MS)}
    ORDER BY n.at DESC, n.id DESC LIMIT ${NOTICES_MOST}`;
}
