CREATE TABLE "PageReport" (
    "id" TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "pageUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reason" "ReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "PageReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500),
    CONSTRAINT "PageReport_self_check" CHECK ("userId" <> "pageUserId")
);
CREATE UNIQUE INDEX "PageReport_userId_pageUserId_key" ON "PageReport"("userId", "pageUserId");
CREATE INDEX "PageReport_pageUserId_idx" ON "PageReport"("pageUserId");
