CREATE TABLE "Talk" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "pinnedAt" TIMESTAMPTZ,
    "closedAt" TIMESTAMPTZ,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "lastReplyAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Talk_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Talk_title_check" CHECK (char_length("title") BETWEEN 1 AND 80),
    CONSTRAINT "Talk_body_check" CHECK ("body" IS NULL OR char_length("body") BETWEEN 1 AND 2000),
    CONSTRAINT "Talk_counts_check" CHECK ("replyCount" >= 0 AND "likeCount" >= 0),
    CONSTRAINT "Talk_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "Talk_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "Talk_gameId_madeAt_idx" ON "Talk"("gameId", "madeAt");
CREATE INDEX "Talk_gameId_lastReplyAt_idx" ON "Talk"("gameId", "lastReplyAt");
CREATE INDEX "Talk_userId_idx" ON "Talk"("userId");

CREATE TABLE "TalkReply" (
    "id" TEXT NOT NULL,
    "talkId" TEXT NOT NULL REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "parentId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "words" TEXT NOT NULL,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TalkReply_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkReply_words_check" CHECK (char_length("words") BETWEEN 1 AND 2000),
    CONSTRAINT "TalkReply_parent_check" CHECK ("parentId" IS NULL OR "parentId" <> "id"),
    CONSTRAINT "TalkReply_likeCount_check" CHECK ("likeCount" >= 0),
    CONSTRAINT "TalkReply_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "TalkReply_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "TalkReply_talkId_madeAt_idx" ON "TalkReply"("talkId", "madeAt");
CREATE INDEX "TalkReply_parentId_madeAt_idx" ON "TalkReply"("parentId", "madeAt");
CREATE INDEX "TalkReply_userId_idx" ON "TalkReply"("userId");

CREATE TABLE "TalkLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "talkId" TEXT REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "replyId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "likedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "TalkLike_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkLike_one_check" CHECK (("talkId" IS NULL) <> ("replyId" IS NULL))
);
CREATE UNIQUE INDEX "TalkLike_userId_talkId_key" ON "TalkLike"("userId", "talkId");
CREATE UNIQUE INDEX "TalkLike_userId_replyId_key" ON "TalkLike"("userId", "replyId");
CREATE INDEX "TalkLike_talkId_idx" ON "TalkLike"("talkId");
CREATE INDEX "TalkLike_replyId_idx" ON "TalkLike"("replyId");

CREATE TABLE "TalkReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "talkId" TEXT REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "replyId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reason" "PostReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "TalkReport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkReport_one_check" CHECK (("talkId" IS NULL) <> ("replyId" IS NULL)),
    CONSTRAINT "TalkReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500)
);
CREATE UNIQUE INDEX "TalkReport_userId_talkId_key" ON "TalkReport"("userId", "talkId");
CREATE UNIQUE INDEX "TalkReport_userId_replyId_key" ON "TalkReport"("userId", "replyId");
CREATE INDEX "TalkReport_talkId_idx" ON "TalkReport"("talkId");
CREATE INDEX "TalkReport_replyId_idx" ON "TalkReport"("replyId");
