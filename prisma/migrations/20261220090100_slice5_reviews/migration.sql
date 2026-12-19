CREATE TYPE "PostReportReason" AS ENUM ('not_for_kids', 'hateful', 'scam', 'private_info', 'other');

CREATE TABLE "PlayerReview" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "stars" INTEGER NOT NULL,
    "tellAFriend" BOOLEAN,
    "words" TEXT,
    "showsPlayed" BOOLEAN NOT NULL DEFAULT true,
    "playedSeconds" INTEGER NOT NULL,
    "fromPlaytest" BOOLEAN NOT NULL DEFAULT false,
    "yesCount" INTEGER NOT NULL DEFAULT 0,
    "noCount" INTEGER NOT NULL DEFAULT 0,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PlayerReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PlayerReview_stars_check" CHECK ("stars" BETWEEN 1 AND 5),
    CONSTRAINT "PlayerReview_words_check" CHECK ("words" IS NULL OR char_length("words") BETWEEN 1 AND 500),
    CONSTRAINT "PlayerReview_played_check" CHECK ("playedSeconds" >= 900),
    CONSTRAINT "PlayerReview_counts_check" CHECK ("yesCount" >= 0 AND "noCount" >= 0),
    CONSTRAINT "PlayerReview_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "PlayerReview_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "PlayerReview_gameId_userId_key" ON "PlayerReview"("gameId", "userId");
CREATE INDEX "PlayerReview_gameId_madeAt_idx" ON "PlayerReview"("gameId", "madeAt");
CREATE INDEX "PlayerReview_userId_idx" ON "PlayerReview"("userId");

CREATE TABLE "ReviewVote" (
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "helpful" BOOLEAN NOT NULL,
    "votedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "ReviewVote_pkey" PRIMARY KEY ("reviewId", "userId")
);
CREATE INDEX "ReviewVote_userId_idx" ON "ReviewVote"("userId");

CREATE TABLE "ReviewAnswer" (
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "words" TEXT NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ReviewAnswer_pkey" PRIMARY KEY ("reviewId"),
    CONSTRAINT "ReviewAnswer_words_check" CHECK (char_length("words") BETWEEN 1 AND 1000),
    CONSTRAINT "ReviewAnswer_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "ReviewAnswer_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "ReviewAnswer_userId_idx" ON "ReviewAnswer"("userId");

CREATE TABLE "ReviewReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "onAnswer" BOOLEAN NOT NULL DEFAULT false,
    "reason" "PostReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "ReviewReport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ReviewReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500)
);
CREATE UNIQUE INDEX "ReviewReport_userId_reviewId_onAnswer_key" ON "ReviewReport"("userId", "reviewId", "onAnswer");
CREATE INDEX "ReviewReport_reviewId_idx" ON "ReviewReport"("reviewId");
