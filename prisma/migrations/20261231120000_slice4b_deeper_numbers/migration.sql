-- Deeper numbers for makers: what brought a play and what it was played on, and how each clip did in the feed on a day. Two new tables,
-- which the older Worker never reads. Undoing it: tests/scripts/rollback/slice4b_deeper_numbers.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "CameFrom" AS ENUM ('feed', 'feed_page', 'maker_page', 'friend', 'search', 'other');

CREATE TYPE "PlayedOn" AS ENUM ('phone', 'tablet', 'computer');

CREATE TABLE "PlayCame" (
    "sessionId" TEXT NOT NULL,
    "source" "CameFrom" NOT NULL,
    "device" "PlayedOn" NOT NULL,

    CONSTRAINT "PlayCame_pkey" PRIMARY KEY ("sessionId")
);

CREATE TABLE "ClipDay" (
    "gameId" TEXT NOT NULL,
    "clip" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "shown" INTEGER NOT NULL DEFAULT 0,
    "watched" INTEGER NOT NULL DEFAULT 0,
    "played" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ClipDay_pkey" PRIMARY KEY ("gameId","clip","day"),
    CONSTRAINT "ClipDay_clip_check" CHECK ("clip" ~ '^(upright|wide)-[0-9a-f]{16}$'),
    CONSTRAINT "ClipDay_counts_check" CHECK ("shown" >= 0 AND "watched" >= 0 AND "played" >= 0)
);

ALTER TABLE "PlayCame" ADD CONSTRAINT "PlayCame_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PlaySession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ClipDay" ADD CONSTRAINT "ClipDay_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
