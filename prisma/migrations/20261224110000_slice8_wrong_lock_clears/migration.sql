BEGIN;

SET LOCAL lock_timeout = '5s';

-- When what was copied about the person may be cleared: 7 days after a wrong call. Only the change that gives that answer can
-- set it, and until it is cleared it can only move later. A wrong call from before this, or one an older Worker writes, has
-- none, so nothing here ever clears it.
ALTER TABLE "ChildSafetyCase" ADD COLUMN "clearsAt" TIMESTAMPTZ;

-- A case is still kept. Three things are added, all for a wrong call that isn't cleared yet. `facts` can be emptied to '{}' once
-- `clearsAt` has passed, while no other case about the same person or the same file is open or reported. Until then a report can
-- take the place of the wrong call. And `clearsAt` can move later, by itself, which only keeps everything longer. This sees no
-- case that another transaction hasn't committed: the job holds the person's page, as every lock does, and that keeps those out.
-- The triggers that call this stay as they are, and no row is written here.
CREATE OR REPLACE FUNCTION "ChildSafetyCase_kept"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    may TEXT[] := ARRAY['settledAt'];
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD."reportedAt" IS NULL AND OLD."notHarmAt" IS NULL THEN
            may := may || ARRAY['reportNumber', 'reportedAt', 'reportedById', 'notHarmAt', 'notHarmById'];
            -- The hour is for clocks that differ. Without it, a wrong call dated last week could be cleared at once.
            IF NEW."notHarmAt" > now() - INTERVAL '1 hour' AND NEW."clearsAt" >= NEW."notHarmAt" + INTERVAL '168 hours' THEN
                may := may || ARRAY['clearsAt'];
            END IF;
        ELSIF OLD."clearsAt" IS NOT NULL AND OLD."facts" <> '{}'::JSONB THEN
            IF NEW."reportedAt" IS NOT NULL AND NEW."notHarmAt" IS NULL AND NEW."clearsAt" IS NULL THEN
                may := may || ARRAY['reportNumber', 'reportedAt', 'reportedById', 'notHarmAt', 'notHarmById', 'clearsAt'];
            ELSIF NEW."facts" = '{}'::JSONB AND OLD."clearsAt" <= now() AND NOT EXISTS (
                SELECT FROM "ChildSafetyCase" other
                WHERE other."id" <> OLD."id" AND other."notHarmAt" IS NULL
                    AND (other."uploaderId" = OLD."uploaderId" OR other."key" = OLD."key")
            ) THEN
                may := may || ARRAY['facts'];
            ELSIF NEW."clearsAt" > OLD."clearsAt" THEN
                may := may || ARRAY['clearsAt'];
            END IF;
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
