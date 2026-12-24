import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { ageBand } from "../../accounts/accounts.ts";
import { apartSql } from "../../people/people.ts";
import { chicagoDay, lookedAtNow } from "../../record/record.ts";
import { LIMITS } from "../limits.ts";
import { notBuilt } from "../not-built.ts";
import type { PostState, SeenPost } from "../ports.ts";
import { canSee, clipIdOf, factsOf, type Asker, type PostRows, type Why } from "../states.ts";

type Row = Pick<PostRows, "id" | "state" | "gone" | "round" | "encoded" | "harm" | "reported">
  & Pick<PostRows["game"], "makerId" | "ageRating" | "out" | "takesPosts" | "apart"> & { creatorId: string; adultOn: Date | null; here: boolean };
/**
 * These posts as whoever asks may see them. One that isn't in the answer isn't there for them. All that says so is read here, in one question, as
 * a clip that plays longer than its address is good asks it for each piece. Unit A10 adds the streams.
 */
export async function seenPosts(root: Parameters<typeof factsOf>[0], asker: Asker, ids: readonly string[], clock = systemClock): Promise<ReadonlyMap<string, SeenPost>> {
  const now = new Date(clock.epochMs());
  const rows = await prisma().$queryRaw<Row[]>`
    SELECT p.id, p.state, p."creatorUserId" AS "creatorId", u."adultOn", g."makerUserId" AS "makerId", coalesce(g."ageRating", 'age_18') AS "ageRating",
      EXISTS (SELECT 1 FROM "LockedPostDeleted" d WHERE d."postId" = p.id) AS gone,
      CASE WHEN c."cameAt" IS NOT NULL THEN c.round END AS round, c."encodedAt" IS NOT NULL AS encoded,
      u.status = 'active' AND NOT EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId" = u.id AND h."liftedAt" IS NULL
        AND (h.until IS NULL OR h.until > ${now}::timestamptz)) AS here,
      g.state = 'live' AND g."livePullId" IS NOT NULL AS out,
      NOT EXISTS (SELECT 1 FROM "FanClipsOff" f WHERE f."gameId" = g.id) AS "takesPosts",
      NOT ${apartSql(Prisma.sql`p."creatorUserId"`, Prisma.sql`g."makerUserId"`)} AS apart,
      -- Only staff see a post for this, so it is asked for them alone.
      ${asker === "reports"}::boolean AND EXISTS (SELECT 1 FROM "CreatorReport" r WHERE r."postId" = p.id) AS reported,
      coalesce((SELECT json_agg(json_build_object(
          'last', (SELECT b."closedAs" FROM "CreatorReport" b WHERE b."userId" = r."userId" AND b.reason = 'child' AND b."closedAs" <> 'gone'
            ORDER BY b."closedAt" DESC LIMIT 1),
          'again', EXISTS (SELECT 1 FROM "CreatorReport" b WHERE b."postId" = r."postId" AND b.reason = 'child' AND b."closedAs" <> 'gone')))
        FROM "CreatorReport" r WHERE r."postId" = p.id AND r.reason = 'child' AND r."closedAt" IS NULL), '[]') AS harm
    FROM "CreatorPost" p JOIN "FanClip" c ON c."postId" = p.id JOIN "User" u ON u.id = p."creatorUserId" JOIN "Game" g ON g.id = p."gameId"
    WHERE p.id = ANY(${[...ids]}::text[])`;
  return new Map(rows.flatMap(({ creatorId, adultOn, here, makerId, ageRating, out, takesPosts, apart, ...post }) => {
    const seen = canSee(asker, factsOf(root, { ...post, kind: "clip", seenAt: null, switchedOff: false,
      creator: { id: creatorId, ageBand: ageBand(adultOn, clock), here, stopped: false }, game: { makerId, ageRating, out, takesPosts, apart } }, clock));
    return seen ? [[post.id, seen] as const] : [];
  }));
}

/**
 * Puts a locked post where `afterLock()` says, and answers that, or null when it isn't locked any more. `rest` is what its look said without the
 * harm. `childsafety` calls it once the Owner says that it isn't harm, and nobody else does. Unit A7.
 */
export const fromLock: (tx: Prisma.TransactionClient, postId: string, rest: { to: "shown" } | { to: "sent_back"; why: Why }, now: Date) =>
  Promise<PostState | null> = notBuilt;

type Tx = Prisma.TransactionClient;
/**
 * The number of the clip that is here and of the upload that began last, of a post of theirs that takes a file now. It holds the post, so
 * nothing sends, locks or deletes it meanwhile.
 */
async function takesFile(tx: Tx, userId: string, postId: string) {
  const [post] = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "CreatorPost" WHERE "id" = ${postId} AND "creatorUserId" = ${userId}
    AND "kind" = 'clip' AND "state" IN ('draft', 'sent_back', 'failed') FOR NO KEY UPDATE`;
  return post ? tx.fanClip.findUnique({ where: { postId }, select: { round: true, uploads: true } }) : null;
}

/**
 * The number of an upload that starts now, which no other gets. `missing`: there is no such post of theirs that takes a file. `day`: five of
 * this post began today. It is asked once the post is known to be theirs, so nobody can use up what another has.
 */
export const startUpload = (userId: string, postId: string, clock: Clock) => prisma().$transaction(async (tx): Promise<number | "missing" | "day"> => {
  if (!await takesFile(tx, userId, postId)) return "missing";
  const key = `api:fan-clip:${postId}:${chicagoDay(new Date(clock.epochMs())).day}`;
  if (!(await createRateLimiter(tx as PrismaClient, clock).hit(key, { max: LIMITS.uploadsADay, windowMs: 24 * 60 * 60_000 })).allowed) return "day";
  const { uploads } = await tx.fanClip.update({ where: { postId }, data: { uploads: { increment: 1 } }, select: { uploads: true } });
  return uploads;
});

/**
 * Puts a file that is whole in its post. Null when the post takes none any more, or another upload began since, and then nothing changes.
 * `before` is the number of the clip whose place it takes, or 0, and `looked` says that our AI looks at that one right now.
 */
export const keepUpload = (userId: string, postId: string, { round, type, bytes }: { round: number; type: string; bytes: number }, now: Date) =>
  prisma().$transaction(async tx => {
    const clip = await takesFile(tx, userId, postId);
    if (clip?.uploads !== round) return null;
    const before = clip.round;
    await tx.fanClip.update({ where: { postId }, data: { round, type, bytes, cameAt: now,
      failed: null, width: null, height: null, durationMs: null, sizes: [], encodedAt: null, tries: 0 } });
    return { before, looked: (await lookedAtNow(tx, userId, ["fan_clip"], now)).has(clipIdOf(postId, before)) };
  });
