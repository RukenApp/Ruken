BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "AskAnswer" AS ENUM ('yes', 'no', 'taken_back');

CREATE TYPE "SuggestionState" AS ENUM ('open', 'taken', 'left');

CREATE TABLE "StaffAsk" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "subjectKind" TEXT,
    "subjectId" TEXT,
    "why" TEXT NOT NULL,
    "payload" JSONB,
    "askedById" TEXT NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,
    "answer" "AskAnswer",
    "answeredById" TEXT,
    "answeredAt" TIMESTAMPTZ,
    "doneAlone" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "StaffAsk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StaffSwitch" (
    "name" TEXT NOT NULL,
    "off" BOOLEAN NOT NULL,
    "why" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffSwitch_pkey" PRIMARY KEY ("name")
);

CREATE TABLE "StaffNote" (
    "id" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "words" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StaffAway" (
    "userId" TEXT NOT NULL,
    "fromAt" TIMESTAMPTZ NOT NULL,
    "until" TIMESTAMPTZ NOT NULL,
    "coverId" TEXT,

    CONSTRAINT "StaffAway_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "StaffLookOver" (
    "recordId" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "agreed" BOOLEAN NOT NULL,
    "why" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffLookOver_pkey" PRIMARY KEY ("recordId")
);

CREATE TABLE "StaffPractice" (
    "userId" TEXT NOT NULL,
    "caseRef" TEXT NOT NULL,
    "call" TEXT NOT NULL,
    "teamCall" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffPractice_pkey" PRIMARY KEY ("userId","caseRef")
);

CREATE TABLE "StaffHowTo" (
    "id" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffHowTo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StaffHowToSuggestion" (
    "id" TEXT NOT NULL,
    "pageId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "aiCallId" TEXT NOT NULL,
    "state" "SuggestionState" NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "decidedById" TEXT,

    CONSTRAINT "StaffHowToSuggestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "StaffAsk_answer_askedAt_idx" ON "StaffAsk"("answer", "askedAt");

CREATE INDEX "StaffNote_subjectKind_subjectId_at_idx" ON "StaffNote"("subjectKind", "subjectId", "at");

CREATE UNIQUE INDEX "StaffHowTo_slug_key" ON "StaffHowTo"("slug");

CREATE INDEX "StaffHowToSuggestion_state_at_idx" ON "StaffHowToSuggestion"("state", "at");

ALTER TABLE "StaffAway" ADD CONSTRAINT "StaffAway_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffPractice" ADD CONSTRAINT "StaffPractice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffHowToSuggestion" ADD CONSTRAINT "StaffHowToSuggestion_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "StaffHowTo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "StaffAsk" ADD CONSTRAINT "StaffAsk_answeredById_check"
    CHECK ("answeredById" IS NULL OR "answeredById" <> "askedById" OR "doneAlone" OR "answer" = 'taken_back');

ALTER TABLE "StaffNote" ADD CONSTRAINT "StaffNote_words_check"
    CHECK (char_length("words") <= 1000);

ALTER TABLE "StaffHowTo" ADD CONSTRAINT "StaffHowTo_body_check"
    CHECK (char_length("body") <= 20000);

COMMIT;
