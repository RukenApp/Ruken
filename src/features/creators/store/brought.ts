import { prisma } from "../../../lib/server/db.ts";

/**
 * Keeps that this post brought this person, when that play is theirs, the post is of the game they opened, and they never opened it before. The
 * first row of a player and a game stays. Of two plays at once that is the older one's, unless the newer one's was written before the older play
 * was. Only a member's play counts, as only that moves the makers' pool: no playtest, no free game, and none by staff or the game's maker. Never
 * for one of Ruken's own games, which share nothing with creators.
 */
export async function addBrought(userId: string, postId: string, session: string): Promise<void> {
  await prisma().$executeRaw`
    INSERT INTO "PlayerBrought" ("gameId", "playerUserId", "postId", "at")
    SELECT s."gameId", s."userId", p."id", s."startedAt"
    FROM "PlaySession" s JOIN "Game" g ON g."id" = s."gameId" JOIN "CreatorPost" p ON p."id" = ${postId} AND p."gameId" = g."id"
    WHERE s."id" = ${session} AND s."userId" = ${userId} AND s."basis" = 'member' AND g."makerUserId" NOT IN (${userId}, 'ruken-custodian')
      AND NOT EXISTS (SELECT 1 FROM "PlaySession" o WHERE o."userId" = s."userId" AND o."gameId" = s."gameId" AND (o."startedAt", o."id") < (s."startedAt", s."id"))
    ON CONFLICT DO NOTHING`;
}
