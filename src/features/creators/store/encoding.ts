import { prisma } from "../../../lib/server/db.ts";
import type { ClipType } from "../files.ts";
import { clipIdOf, type ClipFailed } from "../states.ts";
import { tellCreator } from "./notices.ts";

interface Pending {
  postId: string;
  round: number;
  type: ClipType;
  tries: number;
  state: "making" | "sent_back" | "shown" | "taken_down";
}

/** Only a sent round. A replacement in a post that was sent back can be here for a day before it is sent. */
export const toMake = (only?: { post: string; round: number }) => prisma().$queryRaw<Pending[]>`
  SELECT c."postId", c.round, c.type, c.tries, p.state::text AS state
  FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p.id
  JOIN "FanClipSent" s ON s."postId" = p.id AND s.round = c.round AND s.at = p."sentAt"
  WHERE p.state IN ('making', 'sent_back', 'shown', 'taken_down')
    AND c."encodedAt" IS NULL AND c."cameAt" IS NOT NULL AND c.failed IS NULL
    AND (${only?.post ?? null}::text IS NULL OR p.id = ${only?.post ?? null}::text AND c.round = ${only?.round ?? null}::int)
  ORDER BY p."sentAt", p.id`;

type Sizes = { width: number; height: number; durationMs: number; sizes: number[] };

/** Hold the post first. A later alarm, a deletion or a replacement can all win while the files are read.
 * A restored post keeps its state, even on failure. It stays hidden until it has its sizes. */
export const recordEncoding = (
  { postId, round, state }: Pending,
  tries: number,
  result: Sizes | ClipFailed | null,
  now: Date,
) =>
  prisma().$transaction(async tx => {
    const [post] = await tx.$queryRaw<{ creatorUserId: string; gameId: string }[]>`
      SELECT "creatorUserId", "gameId" FROM "CreatorPost" WHERE id = ${postId} AND state = ${state}::"CreatorPostState" FOR NO KEY UPDATE`;
    if (!post) return false;
    const where = { postId, round, encodedAt: null, failed: null };
    if (result === null) {
      await tx.fanClip.updateMany({ where: { ...where, tries: { lt: tries } }, data: { tries } });
      return false;
    }
    if (typeof result === "string") {
      if (state !== "making") return false;
      const { count } = await tx.fanClip.updateMany({ where, data: { tries, failed: result } });
      if (count) {
        await tx.creatorPost.update({ where: { id: postId }, data: { state: "failed" } });
        await tellCreator(tx, post.creatorUserId, { kind: "failed", postId, gameId: post.gameId, why: result }, now);
      }
      return count === 1;
    }
    const { width, height, durationMs, sizes } = result;
    const { count } = await tx.fanClip.updateMany({
      where,
      data: { tries, width, height, durationMs, sizes, encodedAt: now },
    });
    if (count && state === "making") {
      await tx.creatorPost.update({ where: { id: postId }, data: { state: "waiting" } });
      await tx.aiLook.create({
        data: {
          kind: "fan_clip",
          thingId: clipIdOf(postId, round),
          personId: post.creatorUserId,
          state: "waiting",
          at: now,
          dueAt: now,
        },
      });
    }
    return count === 1;
  });

/** A new lock can win between committing the sizes and releasing playback. Never remove its marker or its source. */
export const releaseRebuilt = (
  { postId, round }: Pending,
  release: (stillHeld: () => Promise<unknown>) => Promise<void>,
) =>
  prisma().$transaction(
    async tx => {
      const held = await tx.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p.id
    WHERE p.id = ${postId} AND p.state IN ('shown', 'sent_back', 'taken_down')
      AND c.round = ${round} AND c."encodedAt" IS NOT NULL FOR NO KEY UPDATE OF p`;
      if (held.length) await release(() => tx.$queryRaw`SELECT 1`);
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
