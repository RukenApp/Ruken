-- When a maker said they made a game, or may use everything in it. Null for a game sent before Ruken asked.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN "mineAt" TIMESTAMPTZ;

COMMIT;
