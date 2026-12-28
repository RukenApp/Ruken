-- Studios that several people run: which accounts are one, who is on its team and where each works now, and who is asked to
-- join. Three new tables and no change to another, so the older Worker goes on as it was.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_studios.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "StudioRole" AS ENUM ('owner', 'numbers');

-- CreateTable
CREATE TABLE "Studio" (
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Studio_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "StudioMember" (
    "studioId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "StudioRole" NOT NULL,
    "shown" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMPTZ NOT NULL,
    "working" BOOLEAN NOT NULL DEFAULT false,
    "handedAt" TIMESTAMPTZ,

    CONSTRAINT "StudioMember_pkey" PRIMARY KEY ("studioId","userId")
);

-- CreateTable
CREATE TABLE "StudioInvite" (
    "id" TEXT NOT NULL,
    "studioId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "StudioRole" NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StudioInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudioMember_userId_idx" ON "StudioMember"("userId");

-- CreateIndex
CREATE INDEX "StudioInvite_userId_idx" ON "StudioInvite"("userId");

-- CreateIndex
CREATE INDEX "StudioInvite_byId_idx" ON "StudioInvite"("byId");

-- CreateIndex
CREATE UNIQUE INDEX "StudioInvite_studioId_userId_key" ON "StudioInvite"("studioId", "userId");

-- AddForeignKey
ALTER TABLE "Studio" ADD CONSTRAINT "Studio_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioMember" ADD CONSTRAINT "StudioMember_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioMember" ADD CONSTRAINT "StudioMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioInvite" ADD CONSTRAINT "StudioInvite_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioInvite" ADD CONSTRAINT "StudioInvite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudioInvite" ADD CONSTRAINT "StudioInvite_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "StudioMember_working_key" ON "StudioMember"("userId") WHERE "working";

-- Nobody is on their own studio's team twice over: a studio is an account nobody signs in to.
ALTER TABLE "StudioMember" ADD CONSTRAINT "StudioMember_self_check" CHECK ("studioId" <> "userId");

ALTER TABLE "StudioInvite" ADD CONSTRAINT "StudioInvite_self_check" CHECK ("studioId" <> "userId" AND "byId" <> "userId");

COMMIT;
