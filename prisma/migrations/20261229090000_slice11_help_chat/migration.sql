-- The help chat: what people ask Ruken, and what our AI helper or a person at Ruken answers. Three new tables. The money set aside for
-- an AI call gets one more lane, `help`, so its check is written again.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "RukenChatState" AS ENUM ('helper', 'waiting', 'answered', 'done');

CREATE TYPE "RukenChatWriter" AS ENUM ('member', 'helper', 'person');

CREATE TYPE "RukenChatWhy" AS ENUM ('asked', 'unsure', 'money', 'account', 'danger', 'young', 'legal', 'down', 'limit', 'off', 'report');

CREATE TABLE "RukenChat" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "state" "RukenChatState" NOT NULL DEFAULT 'helper',
    "why" "RukenChatWhy",
    "unsure" SMALLINT NOT NULL DEFAULT 0,
    "gist" TEXT,
    "draft" TEXT,
    "askingAt" TIMESTAMPTZ,
    "takenById" TEXT,
    "takenAt" TIMESTAMPTZ,
    "waitsAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "lastAt" TIMESTAMPTZ NOT NULL,
    "doneAt" TIMESTAMPTZ,
    "closedById" TEXT,

    CONSTRAINT "RukenChat_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RukenChatMessage" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "writer" "RukenChatWriter" NOT NULL,
    "byId" TEXT,
    "words" TEXT NOT NULL,
    "page" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "RukenChatMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RukenChatReport" (
    "messageId" TEXT NOT NULL,
    "reason" "HelpReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "RukenChatReport_pkey" PRIMARY KEY ("messageId")
);

CREATE INDEX "RukenChat_userId_lastAt_idx" ON "RukenChat"("userId", "lastAt");

CREATE INDEX "RukenChat_state_waitsAt_idx" ON "RukenChat"("state", "waitsAt");

CREATE INDEX "RukenChat_lastAt_idx" ON "RukenChat"("lastAt");

CREATE INDEX "RukenChatMessage_chatId_madeAt_idx" ON "RukenChatMessage"("chatId", "madeAt");

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_takenById_fkey" FOREIGN KEY ("takenById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RukenChatMessage" ADD CONSTRAINT "RukenChatMessage_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES "RukenChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RukenChatMessage" ADD CONSTRAINT "RukenChatMessage_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RukenChatReport" ADD CONSTRAINT "RukenChatReport_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "RukenChatMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- One chat at a time. A new question goes into the one that isn't done.
CREATE UNIQUE INDEX "RukenChat_open_key" ON "RukenChat"("userId") WHERE "state" <> 'done';

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_state_check"
    CHECK (("state" NOT IN ('waiting', 'answered') OR "why" IS NOT NULL) AND ("state" = 'done') = ("doneAt" IS NOT NULL)
      AND ("state" <> 'helper' OR "why" IS NULL) AND ("state" = 'waiting') = ("waitsAt" IS NOT NULL));

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_words_check"
    CHECK (char_length("gist") <= 300 AND char_length("draft") <= 1000);

ALTER TABLE "RukenChatMessage" ADD CONSTRAINT "RukenChatMessage_words_check"
    CHECK (char_length("words") BETWEEN 1 AND 1000);

ALTER TABLE "RukenChatMessage" ADD CONSTRAINT "RukenChatMessage_writer_check"
    CHECK (("byId" IS NULL OR "writer" = 'person') AND ("page" IS NULL OR "writer" = 'helper'));

ALTER TABLE "RukenChatReport" ADD CONSTRAINT "RukenChatReport_note_check"
    CHECK (char_length("note") <= 500);

ALTER TABLE "AiHold" DROP CONSTRAINT "AiHold_lane_check";

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_lane_check"
    CHECK ("lane" IN ('words', 'pictures', 'staff', 'help'));

COMMIT;
