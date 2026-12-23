-- The Worker goes back first: one that clears cases can't answer a wrong call without this column. Then this file, before
-- `slice8_was_up` and the older ones.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no value can arrive between the check and the drop.
LOCK TABLE "ChildSafetyCase" IN ACCESS EXCLUSIVE MODE;

-- A value says that a case was cleared, or that someone was told it would be.
DO $$
BEGIN
  IF EXISTS (SELECT FROM "ChildSafetyCase" WHERE "clearsAt" IS NOT NULL) THEN
    RAISE EXCEPTION 'slice8 rollback refused: "ChildSafetyCase" holds when a case clears';
  END IF;
END $$;

-- The rule as `slice8_child_safety` made it.
CREATE OR REPLACE FUNCTION "ChildSafetyCase_kept"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    answer TEXT[] := ARRAY['reportNumber', 'reportedAt', 'reportedById', 'notHarmAt', 'notHarmById'];
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD."reportedAt" IS NOT NULL OR OLD."notHarmAt" IS NOT NULL THEN
            answer := ARRAY[]::TEXT[];
        END IF;
        IF to_jsonb(NEW) - 'settledAt'::TEXT - answer = to_jsonb(OLD) - 'settledAt'::TEXT - answer THEN
            RETURN NEW;
        END IF;
    END IF;
    RAISE EXCEPTION 'ChildSafetyCase is kept'
        USING ERRCODE = 'restrict_violation';
END;
$$;

ALTER TABLE "ChildSafetyCase" DROP COLUMN "clearsAt";

COMMIT;
