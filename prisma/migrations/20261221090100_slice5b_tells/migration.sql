CREATE TABLE "UpdateTell" (
    "updateId" TEXT NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "UpdateTell_pkey" PRIMARY KEY ("updateId")
);

CREATE TABLE "TalkSend" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "talkId" TEXT NOT NULL,
    "sentAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TalkSend_people_check" CHECK ("fromId" <> "toId"),
    CONSTRAINT "TalkSend_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TalkSend_toId_sentAt_idx" ON "TalkSend"("toId", "sentAt");

CREATE UNIQUE INDEX "TalkSend_fromId_toId_talkId_key" ON "TalkSend"("fromId", "toId", "talkId");

ALTER TABLE "UpdateTell" ADD CONSTRAINT "UpdateTell_updateId_fkey" FOREIGN KEY ("updateId") REFERENCES "GameUpdate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TalkSend" ADD CONSTRAINT "TalkSend_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TalkSend" ADD CONSTRAINT "TalkSend_toId_fkey" FOREIGN KEY ("toId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TalkSend" ADD CONSTRAINT "TalkSend_talkId_fkey" FOREIGN KEY ("talkId") REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE;
