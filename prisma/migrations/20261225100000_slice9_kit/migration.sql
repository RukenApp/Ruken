BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "DraftState" AS ENUM ('draft', 'waiting', 'sent_back');

CREATE TYPE "SignalKind" AS ENUM ('stat', 'event');

CREATE TABLE "AchievementDraft" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "achievementId" TEXT,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "state" "DraftState" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "AchievementDraft_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GameSignal" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "kind" "SignalKind" NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "lowerIsBetter" BOOLEAN NOT NULL DEFAULT false,
    "stopped" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameSignal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlayerStat" (
    "signalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "best" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PlayerStat_pkey" PRIMARY KEY ("signalId","userId")
);

CREATE TABLE "PlayerEvent" (
    "signalId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "times" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PlayerEvent_pkey" PRIMARY KEY ("signalId","userId","day")
);

CREATE UNIQUE INDEX "AchievementDraft_achievementId_key" ON "AchievementDraft"("achievementId");

CREATE UNIQUE INDEX "AchievementDraft_gameId_code_key" ON "AchievementDraft"("gameId", "code");

CREATE UNIQUE INDEX "GameSignal_gameId_kind_code_key" ON "GameSignal"("gameId", "kind", "code");

CREATE INDEX "PlayerStat_userId_idx" ON "PlayerStat"("userId");

CREATE INDEX "PlayerEvent_userId_idx" ON "PlayerEvent"("userId");

ALTER TABLE "AchievementDraft" ADD CONSTRAINT "AchievementDraft_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AchievementDraft" ADD CONSTRAINT "AchievementDraft_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "GameAchievement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GameSignal" ADD CONSTRAINT "GameSignal_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PlayerStat" ADD CONSTRAINT "PlayerStat_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "GameSignal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PlayerStat" ADD CONSTRAINT "PlayerStat_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PlayerEvent" ADD CONSTRAINT "PlayerEvent_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "GameSignal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PlayerEvent" ADD CONSTRAINT "PlayerEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AchievementDraft" ADD CONSTRAINT "AchievementDraft_code_check"
    CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40);

ALTER TABLE "AchievementDraft" ADD CONSTRAINT "AchievementDraft_words_check"
    CHECK (char_length("title") BETWEEN 1 AND 40 AND char_length("description") BETWEEN 1 AND 80);

-- One that was sent is whole.
ALTER TABLE "AchievementDraft" ADD CONSTRAINT "AchievementDraft_sent_check"
    CHECK ("state" = 'draft' OR num_nulls("description", "sentAt") = 0);

ALTER TABLE "GameSignal" ADD CONSTRAINT "GameSignal_code_check"
    CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40);

ALTER TABLE "GameSignal" ADD CONSTRAINT "GameSignal_name_check"
    CHECK (char_length("name") BETWEEN 1 AND 40);

ALTER TABLE "PlayerStat" ADD CONSTRAINT "PlayerStat_best_check"
    CHECK ("best" BETWEEN -1000000000 AND 1000000000);

ALTER TABLE "PlayerEvent" ADD CONSTRAINT "PlayerEvent_times_check"
    CHECK ("times" > 0);

COMMIT;
