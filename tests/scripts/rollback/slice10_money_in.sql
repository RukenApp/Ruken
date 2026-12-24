BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "MonthCheck", "MoneyDispute", "StudioLine", "MoneyBack", "MoneyIn" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "MonthCheck") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MonthCheck" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyDispute") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyDispute" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StudioLine") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "StudioLine" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyBack") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyBack" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyIn") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyIn" holds rows';
  END IF;
END $$;

DROP TABLE "MonthCheck";
DROP TABLE "MoneyDispute";
DROP TABLE "StudioLine";
DROP TABLE "MoneyBack";
DROP TABLE "MoneyIn";
DROP FUNCTION "MoneyBack_turns"();
DROP TYPE "DisputeAnswer";
DROP TYPE "MoneyDisputeState";
DROP TYPE "StudioLineKind";
DROP TYPE "MoneyBackKind";
DROP TYPE "MoneyInKind";

COMMIT;
