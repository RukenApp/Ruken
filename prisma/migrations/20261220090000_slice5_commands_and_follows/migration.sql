CREATE TABLE "CommandReceipt" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "result" JSONB,
    "undo" JSONB,
    "undoneAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "CommandReceipt_pkey" PRIMARY KEY ("userId", "id"),
    CONSTRAINT "CommandReceipt_id_check" CHECK ("id" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
    CONSTRAINT "CommandReceipt_kind_check" CHECK ("kind" ~ '^[a-z]+(-[a-z]+)*$' AND char_length("kind") <= 30),
    CONSTRAINT "CommandReceipt_fingerprint_check" CHECK ("fingerprint" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "CommandReceipt_result_check" CHECK ("result" IS NULL OR (jsonb_typeof("result") = 'object' AND char_length("result"::text) <= 2000)),
    CONSTRAINT "CommandReceipt_undo_check" CHECK (("undo" IS NULL OR jsonb_typeof("undo") = 'object') AND ("undoneAt" IS NULL OR "undo" IS NOT NULL))
);
CREATE INDEX "CommandReceipt_madeAt_idx" ON "CommandReceipt"("madeAt");

CREATE TABLE "GameFollow" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "followedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "GameFollow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GameFollow_userId_gameId_key" ON "GameFollow"("userId", "gameId");
CREATE INDEX "GameFollow_gameId_idx" ON "GameFollow"("gameId");

CREATE TABLE "YourTurnRemoval" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "removedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "YourTurnRemoval_pkey" PRIMARY KEY ("userId", "gameId")
);
CREATE INDEX "YourTurnRemoval_gameId_idx" ON "YourTurnRemoval"("gameId");
