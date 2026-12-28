-- People on a studio's team who can edit, and what they changed until an Owner says yes: two columns that say who can, who changed which
-- part of a live game last, and what waits for an Owner. The older Worker reads someone who can edit as someone who sees numbers.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_owners_ok.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "StudioInvite" ADD COLUMN "edits" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "StudioMember" ADD COLUMN "edits" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "GameEdit" (
    "gameId" TEXT NOT NULL,
    "part" "GamePart" NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameEdit_pkey" PRIMARY KEY ("gameId","part")
);

-- CreateTable
CREATE TABLE "OwnerAsk" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "awardId" TEXT,
    "byId" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "words" TEXT,
    "backBy" TEXT,
    "backAt" TIMESTAMPTZ,

    CONSTRAINT "OwnerAsk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameEdit_byId_idx" ON "GameEdit"("byId");

-- CreateIndex
CREATE UNIQUE INDEX "OwnerAsk_awardId_key" ON "OwnerAsk"("awardId");

-- CreateIndex
CREATE INDEX "OwnerAsk_gameId_idx" ON "OwnerAsk"("gameId");

-- CreateIndex
CREATE INDEX "OwnerAsk_byId_idx" ON "OwnerAsk"("byId");

-- CreateIndex
CREATE INDEX "OwnerAsk_backBy_idx" ON "OwnerAsk"("backBy");

-- AddForeignKey
ALTER TABLE "GameEdit" ADD CONSTRAINT "GameEdit_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameEdit" ADD CONSTRAINT "GameEdit_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_awardId_fkey" FOREIGN KEY ("awardId") REFERENCES "AchievementDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_backBy_fkey" FOREIGN KEY ("backBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "OwnerAsk_game_key" ON "OwnerAsk"("gameId") WHERE "awardId" IS NULL;

-- What came back says when. Who sent it back can have left since.
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_back_check" CHECK (("words" IS NULL) = ("backAt" IS NULL) AND ("backBy" IS NULL OR "backAt" IS NOT NULL));

COMMIT;
