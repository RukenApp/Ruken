BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "ChildSafetyCase" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "lockedKey" TEXT NOT NULL,
    "sentAt" TIMESTAMPTZ,
    "wasUp" BOOLEAN NOT NULL,
    "why" TEXT,
    "aiCallId" TEXT,
    "uploaderId" TEXT NOT NULL,
    "facts" JSONB NOT NULL,
    "lockedAt" TIMESTAMPTZ NOT NULL,
    "lockedById" TEXT NOT NULL,
    "settledAt" TIMESTAMPTZ,
    "reportNumber" TEXT,
    "reportedAt" TIMESTAMPTZ,
    "reportedById" TEXT,
    "notHarmAt" TIMESTAMPTZ,
    "notHarmById" TEXT,

    CONSTRAINT "ChildSafetyCase_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChildSafetyCase_lockedKey_key" ON "ChildSafetyCase"("lockedKey");

CREATE INDEX "ChildSafetyCase_key_idx" ON "ChildSafetyCase"("key");

-- An answer has all of its parts, and a case never has both.
ALTER TABLE "ChildSafetyCase" ADD CONSTRAINT "ChildSafetyCase_answer_check" CHECK (
    num_nonnulls("reportNumber", "reportedAt", "reportedById") IN (0, 3)
    AND num_nonnulls("notHarmAt", "notHarmById") IN (0, 2)
    AND ("reportedAt" IS NULL OR "notHarmAt" IS NULL)
);

-- A case is kept. Only the move of its file can be marked, and one answer given.
CREATE FUNCTION "ChildSafetyCase_kept"() RETURNS trigger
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

CREATE TRIGGER "ChildSafetyCase_kept" BEFORE UPDATE OR DELETE ON "ChildSafetyCase"
    FOR EACH ROW EXECUTE FUNCTION "ChildSafetyCase_kept"();

CREATE TRIGGER "ChildSafetyCase_kept_truncate" BEFORE TRUNCATE ON "ChildSafetyCase"
    FOR EACH STATEMENT EXECUTE FUNCTION "ChildSafetyCase_kept"();

COMMIT;
