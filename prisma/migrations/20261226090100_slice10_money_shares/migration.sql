BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "ShareAskState" AS ENUM ('open', 'agreed', 'taken_back');

CREATE TYPE "ShareAnswer" AS ENUM ('yes', 'no');

CREATE TABLE "ShareAsk" (
    "id" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "state" "ShareAskState" NOT NULL DEFAULT 'open',
    "askedAt" TIMESTAMPTZ NOT NULL,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "ShareAsk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SharePart" (
    "askId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "percent" INTEGER NOT NULL,
    "answer" "ShareAnswer",
    "answeredAt" TIMESTAMPTZ,

    CONSTRAINT "SharePart_pkey" PRIMARY KEY ("askId", "userId")
);

CREATE TABLE "SplitVersion" (
    "id" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "fromPeriod" TEXT NOT NULL,
    "askId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "SplitVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SplitShare" (
    "versionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "percent" INTEGER NOT NULL,

    CONSTRAINT "SplitShare_pkey" PRIMARY KEY ("versionId", "userId")
);

CREATE TABLE "StatementQuestion" (
    "id" TEXT NOT NULL,
    "statementId" TEXT NOT NULL,
    "lineKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "says" TEXT NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,
    "answer" TEXT,
    "answeredById" TEXT,
    "answeredAt" TIMESTAMPTZ,

    CONSTRAINT "StatementQuestion_pkey" PRIMARY KEY ("id")
);

-- A studio has one open ask at a time.
CREATE UNIQUE INDEX "ShareAsk_open_key" ON "ShareAsk"("studioUserId") WHERE "state" = 'open';

CREATE INDEX "SharePart_userId_idx" ON "SharePart"("userId");

CREATE UNIQUE INDEX "SplitVersion_askId_key" ON "SplitVersion"("askId");

CREATE INDEX "SplitVersion_studioUserId_fromPeriod_idx" ON "SplitVersion"("studioUserId", "fromPeriod");

CREATE INDEX "SplitShare_userId_idx" ON "SplitShare"("userId");

CREATE INDEX "StatementQuestion_userId_askedAt_idx" ON "StatementQuestion"("userId", "askedAt");

CREATE INDEX "StatementQuestion_waiting_idx" ON "StatementQuestion"("askedAt") WHERE "answeredAt" IS NULL;

ALTER TABLE "ShareAsk" ADD CONSTRAINT "ShareAsk_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SharePart" ADD CONSTRAINT "SharePart_askId_fkey" FOREIGN KEY ("askId") REFERENCES "ShareAsk"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SharePart" ADD CONSTRAINT "SharePart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SplitVersion" ADD CONSTRAINT "SplitVersion_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SplitVersion" ADD CONSTRAINT "SplitVersion_askId_fkey" FOREIGN KEY ("askId") REFERENCES "ShareAsk"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SplitShare" ADD CONSTRAINT "SplitShare_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "SplitVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SplitShare" ADD CONSTRAINT "SplitShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StatementQuestion" ADD CONSTRAINT "StatementQuestion_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "Statement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StatementQuestion" ADD CONSTRAINT "StatementQuestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 0 is someone who loses their share. They are asked too.
ALTER TABLE "SharePart" ADD CONSTRAINT "SharePart_percent_check"
    CHECK ("percent" BETWEEN 0 AND 100);

ALTER TABLE "SharePart" ADD CONSTRAINT "SharePart_answered_check"
    CHECK (("answer" IS NULL) = ("answeredAt" IS NULL));

ALTER TABLE "SplitShare" ADD CONSTRAINT "SplitShare_percent_check"
    CHECK ("percent" BETWEEN 1 AND 100);

ALTER TABLE "SplitVersion" ADD CONSTRAINT "SplitVersion_fromPeriod_check"
    CHECK ("fromPeriod" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

ALTER TABLE "StatementQuestion" ADD CONSTRAINT "StatementQuestion_words_check"
    CHECK (char_length("lineKey") BETWEEN 1 AND 100 AND char_length("says") BETWEEN 1 AND 500 AND char_length("answer") BETWEEN 1 AND 1000);

ALTER TABLE "StatementQuestion" ADD CONSTRAINT "StatementQuestion_answered_check"
    CHECK (num_nulls("answer", "answeredById", "answeredAt") IN (0, 3));

CREATE TRIGGER "ShareAsk_forward_only" BEFORE UPDATE OR DELETE ON "ShareAsk"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('ShareAsk', 'open>agreed open>taken_back', 'endedAt');

CREATE TRIGGER "ShareAsk_forward_only_truncate" BEFORE TRUNCATE ON "ShareAsk"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('ShareAsk');

CREATE TRIGGER "SplitVersion_append_only" BEFORE UPDATE OR DELETE ON "SplitVersion"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('SplitVersion');

CREATE TRIGGER "SplitVersion_append_only_truncate" BEFORE TRUNCATE ON "SplitVersion"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('SplitVersion');

CREATE TRIGGER "SplitShare_append_only" BEFORE UPDATE OR DELETE ON "SplitShare"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('SplitShare');

CREATE TRIGGER "SplitShare_append_only_truncate" BEFORE TRUNCATE ON "SplitShare"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('SplitShare');

-- A split's percents add up to 100. A split and its shares go in one row at a time, so this waits for COMMIT.
-- TG_ARGV[0] names the column that holds the split's id.
CREATE FUNCTION "SplitVersion_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    version_id text := to_jsonb(NEW) ->> TG_ARGV[0];
    total bigint;
BEGIN
    SELECT coalesce(sum("percent"), 0) INTO total FROM "SplitShare" WHERE "versionId" = version_id;
    IF total <> 100 THEN
        RAISE EXCEPTION 'split % adds up to %, not to 100', version_id, total
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "SplitVersion_whole" AFTER INSERT ON "SplitVersion"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "SplitVersion_whole"('id');

CREATE CONSTRAINT TRIGGER "SplitShare_whole" AFTER INSERT ON "SplitShare"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "SplitVersion_whole"('versionId');

COMMIT;
