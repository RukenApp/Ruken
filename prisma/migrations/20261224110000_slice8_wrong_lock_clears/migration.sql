BEGIN;

SET LOCAL lock_timeout = '5s';

-- A case is still kept. The one thing added: `facts`, what was copied about the person, can be emptied to '{}' by the change
-- that says it isn't harm or by a later one, and only while nothing was reported. It can't be filled again or changed to
-- anything else. The triggers that call this stay as they are, and no row is written here.
CREATE OR REPLACE FUNCTION "ChildSafetyCase_kept"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    may TEXT[] := ARRAY['settledAt'];
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD."reportedAt" IS NULL AND OLD."notHarmAt" IS NULL THEN
            may := may || ARRAY['reportNumber', 'reportedAt', 'reportedById', 'notHarmAt', 'notHarmById'];
        END IF;
        IF NEW."notHarmAt" IS NOT NULL AND num_nonnulls(NEW."reportNumber", NEW."reportedAt", NEW."reportedById") = 0
            AND NEW."facts" = '{}'::JSONB THEN
            may := may || ARRAY['facts'];
        END IF;
        IF to_jsonb(NEW) - may = to_jsonb(OLD) - may THEN
            RETURN NEW;
        END IF;
    END IF;
    RAISE EXCEPTION 'ChildSafetyCase is kept'
        USING ERRCODE = 'restrict_violation';
END;
$$;

COMMIT;
