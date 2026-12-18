-- CreateEnum
CREATE TYPE "AgeCheckStatus" AS ENUM ('pending', 'passed', 'borderline', 'failed', 'banned_face');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "ageCheckTier" TEXT,
ADD COLUMN     "ageVerifiedAt" TIMESTAMPTZ,
ADD COLUMN     "countryCode" TEXT,
ADD COLUMN     "regionCode" TEXT;

-- CreateTable
CREATE TABLE "CountryWaitlist" (
    "id" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMPTZ,

    CONSTRAINT "CountryWaitlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgeCheckAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerSessionId" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "status" "AgeCheckStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "AgeCheckAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CountryWaitlist_countryCode_idx" ON "CountryWaitlist"("countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "CountryWaitlist_phoneNumber_countryCode_key" ON "CountryWaitlist"("phoneNumber", "countryCode");

-- CreateIndex
CREATE UNIQUE INDEX "AgeCheckAttempt_providerSessionId_key" ON "AgeCheckAttempt"("providerSessionId");

-- CreateIndex
CREATE INDEX "AgeCheckAttempt_userId_createdAt_idx" ON "AgeCheckAttempt"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AgeCheckAttempt" ADD CONSTRAINT "AgeCheckAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- PostgreSQL accepts UNKNOWN in a CHECK, so require both halves explicitly.
ALTER TABLE "User"
    ADD CONSTRAINT "User_countryCode_check" CHECK ("countryCode" ~ '^[A-Z]{2}$'),
    ADD CONSTRAINT "User_regionCode_check" CHECK (char_length("regionCode") BETWEEN 1 AND 64),
    ADD CONSTRAINT "User_ageCheck_check" CHECK (
        ("ageVerifiedAt" IS NULL AND "ageCheckTier" IS NULL) OR
        ("ageVerifiedAt" IS NOT NULL AND "ageCheckTier" IS NOT NULL AND "ageCheckTier" IN ('face', 'id'))
    );

ALTER TABLE "MakerPage"
    DROP CONSTRAINT "MakerPage_handle_check",
    ADD CONSTRAINT "MakerPage_handle_check"
        CHECK ("handle" ~ '^[a-z0-9]+([.-][a-z0-9]+)*$' AND char_length("handle") BETWEEN 3 AND 30);

ALTER TABLE "CountryWaitlist"
    ADD CONSTRAINT "CountryWaitlist_countryCode_check" CHECK ("countryCode" ~ '^[A-Z]{2}$'),
    ADD CONSTRAINT "CountryWaitlist_phoneNumber_check" CHECK ("phoneNumber" ~ '^\+[0-9]{8,15}$');

ALTER TABLE "AgeCheckAttempt"
    ADD CONSTRAINT "AgeCheckAttempt_provider_check" CHECK ("provider" IN ('didit', 'fake')),
    ADD CONSTRAINT "AgeCheckAttempt_tier_check" CHECK ("tier" IN ('face', 'id'));
