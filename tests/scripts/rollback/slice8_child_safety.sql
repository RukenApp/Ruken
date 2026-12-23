BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "ChildSafetyCase" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "ChildSafetyCase") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "ChildSafetyCase" holds rows';
  END IF;
END $$;

DROP TRIGGER "ChildSafetyCase_kept" ON "ChildSafetyCase";
DROP TRIGGER "ChildSafetyCase_kept_truncate" ON "ChildSafetyCase";
DROP FUNCTION "ChildSafetyCase_kept"();
DROP TABLE "ChildSafetyCase";

COMMIT;
