-- The versions of a game that players pick from, beside the one for everyone: one table, whose files each pull is of, and a third
-- kind of thing staff check. The older Worker never reads any of it, and its own look for a game's newest files would find a
-- version's too, so none may exist while it runs. Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_editions.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "ListingKind" ADD VALUE 'edition';

-- AlterTable
ALTER TABLE "GamePull" ADD COLUMN "editionId" TEXT;

-- CreateTable
CREATE TABLE "GameEdition" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "adults" BOOLEAN NOT NULL,
    "repoFullName" TEXT,
    "repoBranch" TEXT,
    "repoFolder" TEXT NOT NULL DEFAULT '',
    "zipName" TEXT,
    "contentAnswers" JSONB,
    "contentNote" TEXT,
    "ageRating" "AgeRating",
    "contentMarks" "ContentMark"[] DEFAULT ARRAY[]::"ContentMark"[],
    "state" "DraftState" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ,
    "newPullId" TEXT,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "livePullId" TEXT,
    "liveName" TEXT,
    "liveLine" TEXT,
    "liveAge" "AgeRating",
    "liveMarks" "ContentMark"[] DEFAULT ARRAY[]::"ContentMark"[],
    "liveAt" TIMESTAMPTZ,
    "goneAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameEdition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameEdition_newPullId_key" ON "GameEdition"("newPullId");

-- CreateIndex
CREATE UNIQUE INDEX "GameEdition_livePullId_key" ON "GameEdition"("livePullId");

-- CreateIndex
CREATE UNIQUE INDEX "GameEdition_gameId_code_key" ON "GameEdition"("gameId", "code");

-- CreateIndex
CREATE INDEX "GamePull_editionId_idx" ON "GamePull"("editionId");

-- AddForeignKey
ALTER TABLE "GameEdition" ADD CONSTRAINT "GameEdition_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameEdition" ADD CONSTRAINT "GameEdition_newPullId_fkey" FOREIGN KEY ("newPullId") REFERENCES "GamePull"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameEdition" ADD CONSTRAINT "GameEdition_livePullId_fkey" FOREIGN KEY ("livePullId") REFERENCES "GamePull"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePull" ADD CONSTRAINT "GamePull_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "GameEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GameEdition"
    ADD CONSTRAINT "GameEdition_code_check" CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40),
    ADD CONSTRAINT "GameEdition_words_check" CHECK (
        char_length("name") BETWEEN 1 AND 40 AND char_length("line") BETWEEN 1 AND 60
        AND char_length("liveName") BETWEEN 1 AND 40 AND char_length("liveLine") BETWEEN 1 AND 60 AND char_length("contentNote") <= 100
    ),
    ADD CONSTRAINT "GameEdition_from_check" CHECK ("repoFullName" IS NULL OR "zipName" IS NULL),
    ADD CONSTRAINT "GameEdition_age_check" CHECK (
        ("ageRating" = 'age_18') = "adults" AND (("ageRating" = 'age_18') = (cardinality("contentMarks") > 0))
        AND ("ageRating" IS NULL) = ("contentAnswers" IS NULL)
    ),
    ADD CONSTRAINT "GameEdition_sent_check" CHECK (
        "state" = 'draft' OR ("sentAt" IS NOT NULL AND "ageRating" IS NOT NULL AND ("newPullId" IS NOT NULL OR "livePullId" IS NOT NULL))
    ),
    ADD CONSTRAINT "GameEdition_live_check" CHECK (
        num_nulls("livePullId", "liveName", "liveLine", "liveAge", "liveAt") IN (0, 5)
        AND ("liveAge" = 'age_18') = "adults" AND ("liveAge" = 'age_18') = (cardinality("liveMarks") > 0)
    ),
    ADD CONSTRAINT "GameEdition_gone_check" CHECK ("goneAt" IS NULL OR ("livePullId" IS NULL AND "newPullId" IS NULL AND "state" = 'draft'));

COMMIT;
