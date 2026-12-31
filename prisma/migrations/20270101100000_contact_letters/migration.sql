-- Messages from anyone, with or without an account (/contact), and when the Owner was told of a child safety case.
-- The Worker before it knows neither.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "Letter" (
    "id" TEXT NOT NULL,
    "sentAs" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "where" TEXT,
    "words" TEXT,
    "details" JSONB NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "dueAt" TIMESTAMPTZ,
    "toldAt" TIMESTAMPTZ,
    "remindedAt" TIMESTAMPTZ,
    "answeredAt" TIMESTAMPTZ,
    "answeredById" TEXT,
    "outcome" TEXT,
    "answer" TEXT,
    "asked" TEXT,
    "askedAt" TIMESTAMPTZ,
    "emailedAt" TIMESTAMPTZ,

    CONSTRAINT "Letter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Letter_sentAs_key" ON "Letter"("sentAs");
CREATE INDEX "Letter_answeredAt_at_idx" ON "Letter"("answeredAt", "at");

ALTER TABLE "Letter" ADD CONSTRAINT "Letter_kind_check" CHECK ("kind" IN ('private-picture', 'copying', 'put-back', 'privacy', 'police', 'access', 'security', 'other'));
ALTER TABLE "Letter" ADD CONSTRAINT "Letter_outcome_check" CHECK (("answeredAt" IS NULL AND "outcome" IS NULL AND "answer" IS NULL) OR ("answeredAt" IS NOT NULL AND "outcome" IN ('took_down', 'put_back', 'left', 'answered') AND "answer" IS NOT NULL));
ALTER TABLE "Letter" ADD CONSTRAINT "Letter_words_check" CHECK (length("where") <= 4000 AND length("words") <= 4000 AND length("answer") <= 4000 AND length("asked") <= 4000);

-- The child safety cases the Owner was emailed about. A case itself can't be changed. Those there are already were seen in their room, so only a new one is told.
CREATE TABLE "ChildSafetyTold" (
    "caseId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ChildSafetyTold_pkey" PRIMARY KEY ("caseId")
);
INSERT INTO "ChildSafetyTold" ("caseId", "at") SELECT "id", now() FROM "ChildSafetyCase";

COMMIT;
