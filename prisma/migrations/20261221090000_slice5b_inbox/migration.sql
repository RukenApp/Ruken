CREATE TYPE "ReportOutcomeKind" AS ENUM ('game', 'review', 'answer', 'talk', 'reply', 'help_answer');

CREATE TYPE "ReportOutcomeResult" AS ENUM ('left_up', 'taken_down');

CREATE TABLE "InboxState" (
    "userId" TEXT NOT NULL,
    "seenAt" TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01 00:00:00+00'::timestamp with time zone,
    "studioSeenAt" TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01 00:00:00+00'::timestamp with time zone,
    "pingAnswers" BOOLEAN NOT NULL DEFAULT true,
    "pingPlaytests" BOOLEAN NOT NULL DEFAULT true,
    "pingWishlist" BOOLEAN NOT NULL DEFAULT true,
    "pingUpdates" BOOLEAN NOT NULL DEFAULT false,
    "pingLikes" BOOLEAN NOT NULL DEFAULT false,
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "InboxState_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "ReportOutcome" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "ReportOutcomeKind" NOT NULL,
    "outcome" "ReportOutcomeResult" NOT NULL,
    "decidedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ReportOutcome_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReportOutcome_userId_decidedAt_idx" ON "ReportOutcome"("userId", "decidedAt");

CREATE INDEX "ReportOutcome_decidedAt_idx" ON "ReportOutcome"("decidedAt");

ALTER TABLE "InboxState" ADD CONSTRAINT "InboxState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ReportOutcome" ADD CONSTRAINT "ReportOutcome_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
