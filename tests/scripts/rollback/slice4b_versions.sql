-- Put the Worker before versions live again first, and run this after. It refuses while a game's files came from a .zip: that
-- Worker can't send such a game or show it. Which version players have stays as it is, and what they had before is forgotten.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "Game", "GamePull", "GameVersion", "GameVersionLive" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "Game" WHERE "zipName" IS NOT NULL OR "heldAnswers" -> 'files' ->> 'zipName' IS NOT NULL) THEN
    RAISE EXCEPTION 'slice4b rollback refused: a game came from a .zip';
  END IF;
  IF EXISTS (SELECT FROM "GamePull" WHERE "commitSha" IS NULL) THEN
    RAISE EXCEPTION 'slice4b rollback refused: files came from a .zip';
  END IF;
END $$;

DROP TABLE "GameVersionLive";
DROP TABLE "GameVersion";

ALTER TABLE "GamePull"
    DROP COLUMN "title",
    ALTER COLUMN "commitSha" SET NOT NULL;

ALTER TABLE "Game"
    DROP CONSTRAINT "Game_answered_check",
    DROP COLUMN "zipName",
    ADD CONSTRAINT "Game_answered_check" CHECK (
        "state" NOT IN ('waiting', 'live', 'sent_back', 'taken_off', 'taken_down')
        OR (
            "oneLine" IS NOT NULL
            AND "playsOn" IS NOT NULL
            AND "repoFullName" IS NOT NULL
            AND "ageRating" IS NOT NULL
            AND ("ageRating" <> 'age_18' OR cardinality("contentMarks") > 0)
        )
    );

COMMIT;
