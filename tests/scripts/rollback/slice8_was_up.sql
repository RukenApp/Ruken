BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no value can arrive between the check and the drops.
LOCK TABLE "GameReview", "PageTakedown" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "GameReview" WHERE "wasUp" IS NOT NULL) THEN
    RAISE EXCEPTION 'slice8 rollback refused: "GameReview" holds what was up';
  END IF;
  IF EXISTS (SELECT FROM "PageTakedown" WHERE "wasUp" IS NOT NULL) THEN
    RAISE EXCEPTION 'slice8 rollback refused: "PageTakedown" holds what was up';
  END IF;
END $$;

ALTER TABLE "PageTakedown" DROP COLUMN "wasUp";
ALTER TABLE "GameReview" DROP COLUMN "wasUp";

COMMIT;
