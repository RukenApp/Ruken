BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "AiLook" (
    "kind" TEXT NOT NULL,
    "thingId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
    "tries" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMPTZ NOT NULL,
    "leaseUntil" TIMESTAMPTZ,
    "said" TEXT,
    "scores" JSONB,
    "aiCallId" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "doneAt" TIMESTAMPTZ,

    CONSTRAINT "AiLook_pkey" PRIMARY KEY ("kind", "thingId")
);

CREATE TABLE "AiFlag" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "thingId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "aiCallId" TEXT,
    "reason" TEXT NOT NULL,
    "wouldHide" BOOLEAN NOT NULL,
    "hid" BOOLEAN NOT NULL DEFAULT false,
    "kept" TEXT,
    "said" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "decidedAt" TIMESTAMPTZ,
    "decidedById" TEXT,
    "decision" TEXT,

    CONSTRAINT "AiFlag_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiHold" (
    "id" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "micros" BIGINT NOT NULL,
    "lane" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AiHold_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiLook_state_dueAt_idx" ON "AiLook"("state", "dueAt");

CREATE INDEX "AiLook_personId_idx" ON "AiLook"("personId");

CREATE INDEX "AiLook_said_idx" ON "AiLook"("said");

CREATE INDEX "AiFlag_kind_thingId_idx" ON "AiFlag"("kind", "thingId");

CREATE INDEX "AiFlag_personId_idx" ON "AiFlag"("personId");

CREATE INDEX "AiFlag_said_idx" ON "AiFlag"("said");

-- One undecided flag for each thing.
CREATE UNIQUE INDEX "AiFlag_open_key" ON "AiFlag"("kind", "thingId") WHERE "decidedAt" IS NULL;

ALTER TABLE "AiLook" ADD CONSTRAINT "AiLook_personId_fkey" FOREIGN KEY ("personId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AiFlag" ADD CONSTRAINT "AiFlag_personId_fkey" FOREIGN KEY ("personId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AiLook" ADD CONSTRAINT "AiLook_kind_check"
    CHECK ("kind" ~ '^[a-z][a-z_]{1,31}$');

-- One that is over says when.
ALTER TABLE "AiLook" ADD CONSTRAINT "AiLook_state_check"
    CHECK ("state" IN ('waiting', 'done', 'gave_up', 'skipped') AND ("state" = 'waiting') = ("doneAt" IS NULL));

ALTER TABLE "AiFlag" ADD CONSTRAINT "AiFlag_kind_check"
    CHECK ("kind" ~ '^[a-z][a-z_]{1,31}$' AND "reason" ~ '^[a-z][a-z_]{1,31}$');

-- A decision has its time. It names nobody when the thing was changed or taken away before anyone decided.
ALTER TABLE "AiFlag" ADD CONSTRAINT "AiFlag_decision_check"
    CHECK (("decision" IS NULL) = ("decidedAt" IS NULL) AND ("decidedById" IS NULL OR "decidedAt" IS NOT NULL));

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_micros_check"
    CHECK ("micros" >= 0);

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_lane_check"
    CHECK ("lane" IN ('words', 'pictures', 'staff'));

COMMIT;
