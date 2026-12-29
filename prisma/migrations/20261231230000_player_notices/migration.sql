-- What a player is emailed about, and when they last were. And when each game came out, so nobody is told twice.
-- Two new tables, and nothing older changes.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/player_notices.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "PlayerNotices" (
    "userId" TEXT NOT NULL,
    "playtest" BOOLEAN NOT NULL DEFAULT true,
    "wishlist" BOOLEAN NOT NULL DEFAULT true,
    "changedAt" TIMESTAMPTZ,
    "toldAt" TIMESTAMPTZ,

    CONSTRAINT "PlayerNotices_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "PlayerNotices" ADD CONSTRAINT "PlayerNotices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "GameOut" (
    "gameId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameOut_pkey" PRIMARY KEY ("gameId","at")
);

ALTER TABLE "GameOut" ADD CONSTRAINT "GameOut_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
