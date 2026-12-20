CREATE TYPE "HelpTopic" AS ENUM ('wont_start', 'bought', 'save', 'other');

CREATE TYPE "HelpState" AS ENUM ('open', 'fixed');

CREATE TYPE "HelpReportReason" AS ENUM ('hateful', 'scam', 'spam', 'other');

CREATE TABLE "HelpThread" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topic" "HelpTopic" NOT NULL,
    "state" "HelpState" NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "lastAt" TIMESTAMPTZ NOT NULL,
    "fixedAt" TIMESTAMPTZ,

    CONSTRAINT "HelpThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HelpMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromMaker" BOOLEAN NOT NULL,
    "words" TEXT NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "HelpReportReason",
    "hiddenById" TEXT,

    CONSTRAINT "HelpMessage_words_check" CHECK (char_length("words") BETWEEN 1 AND 1000),
    CONSTRAINT "HelpMessage_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL)),
    CONSTRAINT "HelpMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HelpReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "reason" "HelpReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "HelpReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500),
    CONSTRAINT "HelpReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HelpThread_gameId_lastAt_idx" ON "HelpThread"("gameId", "lastAt");

CREATE INDEX "HelpThread_userId_lastAt_idx" ON "HelpThread"("userId", "lastAt");

CREATE INDEX "HelpMessage_threadId_madeAt_idx" ON "HelpMessage"("threadId", "madeAt");

CREATE INDEX "HelpReport_messageId_idx" ON "HelpReport"("messageId");

CREATE UNIQUE INDEX "HelpReport_userId_messageId_key" ON "HelpReport"("userId", "messageId");

ALTER TABLE "HelpThread" ADD CONSTRAINT "HelpThread_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HelpThread" ADD CONSTRAINT "HelpThread_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HelpMessage" ADD CONSTRAINT "HelpMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "HelpThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "HelpMessage" ADD CONSTRAINT "HelpMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HelpMessage" ADD CONSTRAINT "HelpMessage_hiddenById_fkey" FOREIGN KEY ("hiddenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "HelpReport" ADD CONSTRAINT "HelpReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HelpReport" ADD CONSTRAINT "HelpReport_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "HelpMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "HelpThread_open_key" ON "HelpThread"("userId", "gameId") WHERE state = 'open';
