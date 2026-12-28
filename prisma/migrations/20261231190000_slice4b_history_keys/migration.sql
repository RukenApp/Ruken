-- A game's history, and the keys that let an AI helper, a script or GitHub act for a maker with a role: who changed what in a game with what
-- it was before, the keys, whose new files on GitHub are sent by themselves, and four columns for a Yes that gives a computer a role.
-- The Worker before it reads none of these, so such a key opens nothing there, and it gives no key for such a Yes.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_history_keys.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "ChangeKind" AS ENUM ('name', 'one_line', 'about', 'kind', 'facts', 'other_websites', 'files', 'age_rating', 'release', 'page_look', 'banner', 'clips', 'pictures', 'updates', 'extra', 'achievement', 'sent', 'used', 'state');

-- AlterTable
ALTER TABLE "ComputerSignIn" ADD COLUMN     "edits" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "helperOfId" TEXT,
ADD COLUMN     "makerId" TEXT,
ADD COLUMN     "role" "StudioRole";

-- CreateTable
CREATE TABLE "GameChange" (
    "id" SERIAL NOT NULL,
    "gameId" TEXT NOT NULL,
    "what" "ChangeKind" NOT NULL,
    "subjectId" TEXT,
    "subject" TEXT,
    "before" JSONB,
    "after" JSONB,
    "byId" TEXT,
    "helper" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "wasOut" BOOLEAN NOT NULL DEFAULT false,
    "okById" TEXT,
    "outAt" TIMESTAMPTZ,
    "checked" BOOLEAN NOT NULL DEFAULT false,
    "undoneAt" TIMESTAMPTZ,
    "undoesId" INTEGER,

    CONSTRAINT "GameChange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HelperKey" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "makerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "role" "StudioRole" NOT NULL,
    "edits" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL,
    "lastUsedAt" TIMESTAMPTZ,

    CONSTRAINT "HelperKey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GitHubSend" (
    "makerId" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "since" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GitHubSend_pkey" PRIMARY KEY ("makerId")
);

-- CreateTable
CREATE TABLE "GitHubSeen" (
    "gameId" TEXT NOT NULL,
    "commitSha" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GitHubSeen_pkey" PRIMARY KEY ("gameId")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameChange_undoesId_key" ON "GameChange"("undoesId");

-- CreateIndex
CREATE INDEX "GameChange_gameId_at_idx" ON "GameChange"("gameId", "at");

-- CreateIndex
CREATE INDEX "GameChange_byId_idx" ON "GameChange"("byId");

-- CreateIndex
CREATE INDEX "GameChange_okById_idx" ON "GameChange"("okById");

-- CreateIndex
CREATE INDEX "GameChange_at_idx" ON "GameChange"("at");

-- CreateIndex
CREATE UNIQUE INDEX "HelperKey_keyHash_key" ON "HelperKey"("keyHash");

-- CreateIndex
CREATE INDEX "HelperKey_userId_idx" ON "HelperKey"("userId");

-- CreateIndex
CREATE INDEX "HelperKey_makerId_idx" ON "HelperKey"("makerId");

-- CreateIndex
CREATE INDEX "GitHubSend_byId_idx" ON "GitHubSend"("byId");

-- CreateIndex
CREATE INDEX "ComputerSignIn_helperOfId_idx" ON "ComputerSignIn"("helperOfId");

-- AddForeignKey
ALTER TABLE "ComputerSignIn" ADD CONSTRAINT "ComputerSignIn_helperOfId_fkey" FOREIGN KEY ("helperOfId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComputerSignIn" ADD CONSTRAINT "ComputerSignIn_makerId_fkey" FOREIGN KEY ("makerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_okById_fkey" FOREIGN KEY ("okById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_undoesId_fkey" FOREIGN KEY ("undoesId") REFERENCES "GameChange"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HelperKey" ADD CONSTRAINT "HelperKey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HelperKey" ADD CONSTRAINT "HelperKey_makerId_fkey" FOREIGN KEY ("makerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubSend" ADD CONSTRAINT "GitHubSend_makerId_fkey" FOREIGN KEY ("makerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubSend" ADD CONSTRAINT "GitHubSend_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GitHubSeen" ADD CONSTRAINT "GitHubSeen_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- An undo is a line of its own, and it isn't undone itself.
ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_undone_check" CHECK ("undoesId" IS NULL OR "undoneAt" IS NULL);

ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_helper_check" CHECK (char_length("helper") BETWEEN 1 AND 60);

-- An Owner has everything already.
ALTER TABLE "HelperKey" ADD CONSTRAINT "HelperKey_owner_check" CHECK (NOT ("role" = 'owner' AND "edits"));

ALTER TABLE "HelperKey" ADD CONSTRAINT "HelperKey_name_check" CHECK (char_length("name") BETWEEN 1 AND 60);

-- A Yes with a role says whose it is, for which maker, and which role. Any other says none of it.
ALTER TABLE "ComputerSignIn" ADD CONSTRAINT "ComputerSignIn_role_check" CHECK (
  CASE WHEN "answer" = 'role' THEN "userId" IS NULL AND "helperOfId" IS NOT NULL AND "makerId" IS NOT NULL AND "role" IS NOT NULL
  ELSE "helperOfId" IS NULL AND "makerId" IS NULL AND "role" IS NULL AND NOT "edits" END);

COMMIT;
