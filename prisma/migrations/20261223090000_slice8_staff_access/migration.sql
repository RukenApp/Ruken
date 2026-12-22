BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "StaffJob" AS ENUM ('owner', 'lead', 'checker', 'help', 'money', 'read_only');

CREATE TYPE "StaffRoom" AS ENUM ('to_check', 'safety', 'help', 'money', 'record', 'set_up');

CREATE TABLE "StaffMember" (
    "userId" TEXT NOT NULL,
    "job" "StaffJob" NOT NULL,
    "addedAt" TIMESTAMPTZ NOT NULL,
    "addedById" TEXT NOT NULL,
    "aloneAt" TIMESTAMPTZ,
    "pausedAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,
    "endedWhy" TEXT,

    CONSTRAINT "StaffMember_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "StaffTick" (
    "userId" TEXT NOT NULL,
    "room" "StaffRoom" NOT NULL,
    "givenById" TEXT NOT NULL,
    "givenAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffTick_pkey" PRIMARY KEY ("userId","room")
);

CREATE TABLE "StaffCodeApp" (
    "userId" TEXT NOT NULL,
    "sealed" BYTEA NOT NULL,
    "iv" BYTEA NOT NULL,
    "confirmedAt" TIMESTAMPTZ,
    "lastStep" BIGINT,
    "lostAskedAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StaffCodeApp_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "StaffSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "memberSessionId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "seenAt" TIMESTAMPTZ NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "StaffSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffSession_tokenHash_key" ON "StaffSession"("tokenHash");

CREATE INDEX "StaffSession_userId_expiresAt_idx" ON "StaffSession"("userId", "expiresAt");

ALTER TABLE "StaffMember" ADD CONSTRAINT "StaffMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffTick" ADD CONSTRAINT "StaffTick_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffCodeApp" ADD CONSTRAINT "StaffCodeApp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StaffSession" ADD CONSTRAINT "StaffSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- An index on a constant: at most one row in the whole table can match.
CREATE UNIQUE INDEX "StaffMember_one_owner_key" ON "StaffMember"((true)) WHERE "job" = 'owner' AND "endedAt" IS NULL;

ALTER TABLE "StaffCodeApp" ADD CONSTRAINT "StaffCodeApp_iv_check"
    CHECK (octet_length("iv") = 12);

COMMIT;
