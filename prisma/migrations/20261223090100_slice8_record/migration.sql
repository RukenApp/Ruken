BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "RecordActor" AS ENUM ('person', 'ai', 'system');

CREATE TYPE "AiPort" AS ENUM ('decisions', 'writer', 'pictures', 'links');

CREATE TABLE "StaffRecord" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "actor" "RecordActor" NOT NULL,
    "actorId" TEXT,
    "job" "StaffJob",
    "action" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "subjectKind" TEXT,
    "subjectId" TEXT,
    "why" TEXT,
    "doneAlone" BOOLEAN NOT NULL DEFAULT false,
    "aiCallId" TEXT,
    "detail" JSONB,

    CONSTRAINT "StaffRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiCall" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "port" "AiPort" NOT NULL,
    "adapter" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "subjectKind" TEXT,
    "subjectId" TEXT,
    "verdict" TEXT,
    "sure" SMALLINT,
    "costMicros" BIGINT NOT NULL DEFAULT 0,
    "askedById" TEXT,
    "question" TEXT,
    "answer" TEXT,

    CONSTRAINT "AiCall_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiSpotCheck" (
    "aiCallId" TEXT NOT NULL,
    "week" DATE NOT NULL,
    "checkedById" TEXT NOT NULL,
    "agreed" BOOLEAN NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AiSpotCheck_pkey" PRIMARY KEY ("aiCallId")
);

CREATE TABLE "AiBudget" (
    "month" DATE NOT NULL,
    "limitMicros" BIGINT NOT NULL,
    "spentMicros" BIGINT NOT NULL DEFAULT 0,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AiBudget_pkey" PRIMARY KEY ("month")
);

CREATE INDEX "StaffRecord_at_idx" ON "StaffRecord"("at");

CREATE INDEX "StaffRecord_actorId_at_idx" ON "StaffRecord"("actorId", "at");

CREATE INDEX "StaffRecord_subjectKind_subjectId_at_idx" ON "StaffRecord"("subjectKind", "subjectId", "at");

CREATE INDEX "StaffRecord_action_at_idx" ON "StaffRecord"("action", "at");

CREATE INDEX "AiCall_at_idx" ON "AiCall"("at");

CREATE INDEX "AiCall_subjectKind_subjectId_idx" ON "AiCall"("subjectKind", "subjectId");

CREATE INDEX "AiSpotCheck_week_idx" ON "AiSpotCheck"("week");

ALTER TABLE "AiSpotCheck" ADD CONSTRAINT "AiSpotCheck_aiCallId_fkey" FOREIGN KEY ("aiCallId") REFERENCES "AiCall"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffRecord" ADD CONSTRAINT "StaffRecord_action_check"
    CHECK ("action" ~ '^[a-z][a-z0-9_.]{2,63}$');

ALTER TABLE "StaffRecord" ADD CONSTRAINT "StaffRecord_why_check"
    CHECK (char_length("why") <= 500);

ALTER TABLE "StaffRecord" ADD CONSTRAINT "StaffRecord_detail_check"
    CHECK (octet_length("detail"::text) <= 2048);

ALTER TABLE "StaffRecord" ADD CONSTRAINT "StaffRecord_actor_check"
    CHECK ("actor" <> 'person' OR "actorId" IS NOT NULL);

ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_sure_check"
    CHECK ("sure" BETWEEN 0 AND 100);

ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_question_check"
    CHECK (char_length("question") <= 2000);

ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_answer_check"
    CHECK (char_length("answer") <= 8000);

ALTER TABLE "AiCall" ADD CONSTRAINT "AiCall_costMicros_check"
    CHECK ("costMicros" >= 0);

ALTER TABLE "AiBudget" ADD CONSTRAINT "AiBudget_micros_check"
    CHECK ("limitMicros" >= 0 AND "spentMicros" >= 0);

CREATE FUNCTION "StaffRecord_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'StaffRecord is append-only'
        USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER "StaffRecord_append_only" BEFORE UPDATE OR DELETE ON "StaffRecord"
    FOR EACH ROW EXECUTE FUNCTION "StaffRecord_append_only"();

CREATE TRIGGER "StaffRecord_append_only_truncate" BEFORE TRUNCATE ON "StaffRecord"
    FOR EACH STATEMENT EXECUTE FUNCTION "StaffRecord_append_only"();

CREATE FUNCTION "AiCall_append_only"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'AiCall is append-only'
        USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER "AiCall_append_only" BEFORE UPDATE OR DELETE ON "AiCall"
    FOR EACH ROW EXECUTE FUNCTION "AiCall_append_only"();

CREATE TRIGGER "AiCall_append_only_truncate" BEFORE TRUNCATE ON "AiCall"
    FOR EACH STATEMENT EXECUTE FUNCTION "AiCall_append_only"();

COMMIT;
