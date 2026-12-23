BEGIN;

SET LOCAL lock_timeout = '5s';

-- The rule as `slice8_child_safety` made it. Nothing is dropped, so there is nothing to refuse for: a case that was emptied
-- stays empty, and no other can be. A Worker that empties cases goes back first, or its wrong calls fail.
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

COMMIT;
