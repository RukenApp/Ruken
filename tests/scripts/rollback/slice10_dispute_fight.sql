BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "DisputeFight" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "DisputeFight") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "DisputeFight" holds rows';
  END IF;
END $$;

DROP TABLE "DisputeFight";
DROP TYPE "DisputeFightState";

COMMIT;
