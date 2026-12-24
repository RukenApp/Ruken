BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "GamePulse" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "GamePulse") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "GamePulse" holds rows';
  END IF;
END $$;

DROP TABLE "GamePulse";

COMMIT;
