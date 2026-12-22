BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "StrikeReason" AS ENUM ('hateful', 'sexual', 'scam', 'copied', 'harassment', 'child_safety', 'fraud', 'threats', 'other');

CREATE TYPE "HoldKind" AS ENUM ('days', 'for_good');

CREATE TYPE "MediaKind" AS ENUM ('photo', 'banner', 'link');

CREATE TYPE "MediaState" AS ENUM ('checking', 'shown', 'held', 'refused');

CREATE TYPE "HeldPostKind" AS ENUM ('review', 'answer', 'talk', 'reply');

CREATE TYPE "HeldPostDecision" AS ENUM ('kept_hidden', 'put_back');

CREATE TYPE "AppealDecision" AS ENUM ('changed', 'kept');

CREATE TYPE "ModerationNoticeKind" AS ENUM ('page_report_left_up', 'page_report_taken_down', 'page_taken_down', 'page_back', 'picture_refused', 'picture_back', 'link_refused', 'link_back', 'post_hidden', 'post_back', 'message_taken_down', 'strike', 'hold', 'hold_lifted', 'message_report_left_up', 'message_report_taken_down', 'appeal_changed', 'appeal_kept');

CREATE TABLE "AccountStrike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" "StrikeReason" NOT NULL,
    "note" TEXT,
    "givenById" TEXT NOT NULL,
    "givenAt" TIMESTAMPTZ NOT NULL,
    "fadesAt" TIMESTAMPTZ NOT NULL,
    "liftedAt" TIMESTAMPTZ,
    "liftedById" TEXT,

    CONSTRAINT "AccountStrike_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountHold" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "HoldKind" NOT NULL,
    "reason" "StrikeReason" NOT NULL,
    "fromAt" TIMESTAMPTZ NOT NULL,
    "until" TIMESTAMPTZ,
    "strikeId" TEXT,
    "madeById" TEXT NOT NULL,
    "liftedAt" TIMESTAMPTZ,
    "liftedById" TEXT,

    CONSTRAINT "AccountHold_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BannedPhone" (
    "phoneHash" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "BannedPhone_pkey" PRIMARY KEY ("phoneHash")
);

CREATE TABLE "PageTakedown" (
    "id" TEXT NOT NULL,
    "pageUserId" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "note" TEXT,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "liftedAt" TIMESTAMPTZ,
    "liftedById" TEXT,

    CONSTRAINT "PageTakedown_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MediaCheck" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "key" TEXT NOT NULL,
    "state" "MediaState" NOT NULL,
    "aiCallId" TEXT,
    "why" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "decidedAt" TIMESTAMPTZ,
    "decidedById" TEXT,

    CONSTRAINT "MediaCheck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HeldPost" (
    "id" TEXT NOT NULL,
    "kind" "HeldPostKind" NOT NULL,
    "postId" TEXT NOT NULL,
    "aiCallId" TEXT NOT NULL,
    "hiddenAt" TIMESTAMPTZ NOT NULL,
    "decision" "HeldPostDecision",
    "decidedAt" TIMESTAMPTZ,
    "decidedById" TEXT,

    CONSTRAINT "HeldPost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Appeal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subjectKind" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "words" TEXT NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,
    "firstCallById" TEXT,
    "decision" "AppealDecision",
    "decidedById" TEXT,
    "decidedAt" TIMESTAMPTZ,
    "why" TEXT,
    "doneAlone" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Appeal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ModerationNotice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "ModerationNoticeKind" NOT NULL,
    "studio" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ModerationNotice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AccountStrike_userId_givenAt_idx" ON "AccountStrike"("userId", "givenAt");

CREATE INDEX "AccountHold_userId_until_idx" ON "AccountHold"("userId", "until");

CREATE INDEX "MediaCheck_state_at_idx" ON "MediaCheck"("state", "at");

CREATE INDEX "MediaCheck_ownerId_idx" ON "MediaCheck"("ownerId");

CREATE UNIQUE INDEX "MediaCheck_kind_key_key" ON "MediaCheck"("kind", "key");

CREATE UNIQUE INDEX "Appeal_subjectKind_subjectId_key" ON "Appeal"("subjectKind", "subjectId");

CREATE INDEX "ModerationNotice_userId_studio_at_idx" ON "ModerationNotice"("userId", "studio", "at");

CREATE INDEX "ModerationNotice_at_idx" ON "ModerationNotice"("at");

ALTER TABLE "AccountStrike" ADD CONSTRAINT "AccountStrike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AccountHold" ADD CONSTRAINT "AccountHold_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AccountHold" ADD CONSTRAINT "AccountHold_strikeId_fkey" FOREIGN KEY ("strikeId") REFERENCES "AccountStrike"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PageTakedown" ADD CONSTRAINT "PageTakedown_pageUserId_fkey" FOREIGN KEY ("pageUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MediaCheck" ADD CONSTRAINT "MediaCheck_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ModerationNotice" ADD CONSTRAINT "ModerationNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "PageTakedown_open_key" ON "PageTakedown"("pageUserId") WHERE "liftedAt" IS NULL;

CREATE UNIQUE INDEX "HeldPost_open_key" ON "HeldPost"("kind", "postId") WHERE "decidedAt" IS NULL;

ALTER TABLE "AccountHold" ADD CONSTRAINT "AccountHold_until_check"
    CHECK (("kind" = 'for_good') = ("until" IS NULL));

ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_words_check"
    CHECK (char_length("words") <= 500);

ALTER TABLE "Appeal" ADD CONSTRAINT "Appeal_decidedById_check"
    CHECK ("decidedById" IS NULL OR "firstCallById" IS NULL OR "decidedById" <> "firstCallById" OR "doneAlone");

COMMIT;
