SET LOCAL lock_timeout = '5s';

CREATE TYPE "PersonLimitKind" AS ENUM ('block', 'mute', 'restrict');

CREATE TABLE "PersonLimit" (
    "userId" TEXT NOT NULL,
    "otherId" TEXT NOT NULL,
    "kind" "PersonLimitKind" NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PersonLimit_pkey" PRIMARY KEY ("userId","otherId","kind")
);

CREATE TABLE "FriendSettings" (
    "userId" TEXT NOT NULL,
    "showPlaying" BOOLEAN NOT NULL DEFAULT true,
    "showPlayed" BOOLEAN NOT NULL DEFAULT true,
    "showEarned" BOOLEAN NOT NULL DEFAULT true,
    "changedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "FriendSettings_pkey" PRIMARY KEY ("userId")
);

CREATE INDEX "PersonLimit_otherId_kind_idx" ON "PersonLimit"("otherId", "kind");

CREATE INDEX "PersonLimit_userId_kind_madeAt_idx" ON "PersonLimit"("userId", "kind", "madeAt");

ALTER TABLE "PersonLimit" ADD CONSTRAINT "PersonLimit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PersonLimit" ADD CONSTRAINT "PersonLimit_otherId_fkey" FOREIGN KEY ("otherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FriendSettings" ADD CONSTRAINT "FriendSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PersonLimit" ADD CONSTRAINT "PersonLimit_self_check" CHECK ("userId" <> "otherId");
