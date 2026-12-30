import { expect } from "bun:test";
import type { PrismaClient } from "../../../src/lib/server/db.ts";

// Recompute from the children independently of the repositories' SQL. Return the checked
// snapshot so a caller can also compare it with the state before a reversible action.
export async function countsInView(db: PrismaClient) {
  const active = { user: { status: "active" as const } };
  const orderBy = { id: "asc" as const };
  const likes = { where: active, select: { id: true } };
  const reviews = await db.playerReview.findMany({
    orderBy,
    select: {
      id: true,
      yesCount: true,
      noCount: true,
      votes: { where: active, select: { helpful: true } },
    },
  });
  const talks = await db.talk.findMany({
    orderBy,
    select: {
      id: true,
      replyCount: true,
      likeCount: true,
      lastReplyAt: true,
      likes,
      replies: {
        orderBy,
        select: {
          id: true,
          parentId: true,
          madeAt: true,
          hiddenAt: true,
          user: { select: { status: true } },
          likeCount: true,
          likes,
        },
      },
    },
  });
  return {
    reviews: reviews.map(({ votes, ...stored }) => {
      const yesCount = votes.filter(vote => vote.helpful).length;
      expect(stored, stored.id).toMatchObject({ yesCount, noCount: votes.length - yesCount });
      return stored;
    }),
    talks: talks.map(({ replies, likes, ...stored }) => {
      const visible = replies.filter(r => !r.hiddenAt && r.user.status === "active");
      const roots = new Set(visible.filter(r => !r.parentId).map(r => r.id));
      const times = visible.filter(r => !r.parentId || roots.has(r.parentId)).map(r => r.madeAt.getTime());
      expect(stored, stored.id).toMatchObject({
        likeCount: likes.length,
        replyCount: times.length,
        lastReplyAt: times.length ? new Date(Math.max(...times)) : null,
      });
      return {
        ...stored,
        replies: replies.map(({ id, likeCount, likes }) => {
          expect(likeCount, id).toBe(likes.length);
          return { id, likeCount };
        }),
      };
    }),
  };
}
