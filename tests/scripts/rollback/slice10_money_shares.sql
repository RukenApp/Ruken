BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "StatementQuestion", "SplitShare", "SplitVersion", "SharePart", "ShareAsk" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "StatementQuestion") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "StatementQuestion" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "SplitShare") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "SplitShare" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "SplitVersion") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "SplitVersion" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "SharePart") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "SharePart" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ShareAsk") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "ShareAsk" holds rows';
  END IF;
END $$;

DROP TABLE "StatementQuestion";
DROP TABLE "SplitShare";
DROP TABLE "SplitVersion";
DROP TABLE "SharePart";
DROP TABLE "ShareAsk";
DROP FUNCTION "SplitVersion_whole"();
DROP TYPE "ShareAnswer";
DROP TYPE "ShareAskState";

COMMIT;
