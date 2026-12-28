-- A game's files can come from a .zip on its maker's computer, and every version that was sent keeps its number and when
-- players had it, so a maker can go back to one. The older Worker writes none of this, and its rows still go in.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_versions.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "zipName" TEXT;

-- AlterTable
ALTER TABLE "GamePull" ADD COLUMN     "title" TEXT,
ALTER COLUMN "commitSha" DROP NOT NULL;

-- CreateTable
CREATE TABLE "GameVersion" (
    "pullId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT,
    "sentAt" TIMESTAMPTZ NOT NULL,
    "goneAt" TIMESTAMPTZ,

    CONSTRAINT "GameVersion_pkey" PRIMARY KEY ("pullId")
);

-- CreateTable
CREATE TABLE "GameVersionLive" (
    "id" BIGSERIAL NOT NULL,
    "gameId" TEXT NOT NULL,
    "pullId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "ageRating" "AgeRating",

    CONSTRAINT "GameVersionLive_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameVersion_gameId_number_key" ON "GameVersion"("gameId", "number");

-- CreateIndex
CREATE INDEX "GameVersionLive_gameId_idx" ON "GameVersionLive"("gameId");

-- CreateIndex
CREATE INDEX "GameVersionLive_pullId_idx" ON "GameVersionLive"("pullId");

-- AddForeignKey
ALTER TABLE "GameVersion" ADD CONSTRAINT "GameVersion_pullId_fkey" FOREIGN KEY ("pullId") REFERENCES "GamePull"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameVersion" ADD CONSTRAINT "GameVersion_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameVersionLive" ADD CONSTRAINT "GameVersionLive_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameVersionLive" ADD CONSTRAINT "GameVersionLive_pullId_fkey" FOREIGN KEY ("pullId") REFERENCES "GameVersion"("pullId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GameVersion"
    ADD CONSTRAINT "GameVersion_number_check" CHECK ("number" >= 0),
    ADD CONSTRAINT "GameVersion_name_check" CHECK (char_length("name") BETWEEN 1 AND 200);

ALTER TABLE "GamePull" ADD CONSTRAINT "GamePull_title_check" CHECK (char_length("title") BETWEEN 1 AND 200);

-- Files come from one place, and a game that was sent has one.
ALTER TABLE "Game"
    ADD CONSTRAINT "Game_zipName_check" CHECK ("zipName" IS NULL OR ("repoFullName" IS NULL AND char_length("zipName") BETWEEN 1 AND 200)),
    DROP CONSTRAINT "Game_answered_check",
    ADD CONSTRAINT "Game_answered_check" CHECK (
        "state" NOT IN ('waiting', 'live', 'sent_back', 'taken_off', 'taken_down')
        OR (
            "oneLine" IS NOT NULL
            AND "playsOn" IS NOT NULL
            AND num_nonnulls("repoFullName", "zipName") = 1
            AND "ageRating" IS NOT NULL
            AND ("ageRating" <> 'age_18' OR cardinality("contentMarks") > 0)
        )
    );

-- The versions sent before this: files a person decided on, files that wait for one, and files players have.
INSERT INTO "GameVersion" ("pullId", "gameId", "number", "sentAt")
SELECT p.id, p."gameId", row_number() OVER (PARTITION BY p."gameId" ORDER BY p."pulledAt", p.id) - 1, p."pulledAt"
FROM "GamePull" p JOIN "Game" g ON g.id = p."gameId"
WHERE g."livePullId" = p.id OR (g."pendingPullId" = p.id AND g."pendingSince" IS NOT NULL)
    OR EXISTS (SELECT FROM "GameReview" r WHERE r."pullId" = p.id);

-- When players got them. Nobody wrote down who the old ones were rated for, so nobody can go back to those without a check.
INSERT INTO "GameVersionLive" ("gameId", "pullId", "at", "ageRating")
SELECT "gameId", "pullId", "at", "ageRating" FROM (
    SELECT r."gameId", r."pullId", min(r."decidedAt") AS "at", NULL::"AgeRating" AS "ageRating", false AS now
    FROM "GameReview" r JOIN "Game" g ON g.id = r."gameId" LEFT JOIN "DecisionOutcome" o ON o."reviewId" = r.id
    WHERE r.decision = 'accepted' AND (r."goesOutOn" IS NULL OR o.result = 'applied') AND r."pullId" IS DISTINCT FROM g."livePullId"
    GROUP BY r."gameId", r."pullId"
    UNION ALL
    SELECT g.id, p.id, coalesce(min(r."decidedAt"), p."pulledAt"), g."ageRating", true
    FROM "Game" g JOIN "GamePull" p ON p.id = g."livePullId"
    LEFT JOIN "GameReview" r ON r."pullId" = p.id AND r.decision = 'accepted'
    GROUP BY g.id, p.id
) live ORDER BY now, "at";

-- What players had is never rewritten. The function is the one the membership migration made.
CREATE TRIGGER "GameVersionLive_never_changes" BEFORE UPDATE ON "GameVersionLive"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('GameVersionLive');

COMMIT;
