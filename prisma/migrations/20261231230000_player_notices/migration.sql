-- What a player is emailed about, and when they last were. One new table, and nothing older changes.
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

COMMIT;
