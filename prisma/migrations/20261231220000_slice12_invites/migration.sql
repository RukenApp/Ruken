-- The Owner's invite links for the private beta: how many people each lets in, and how many joined with it. Never who.
-- And since when an account waits to be let in. The Worker before it knows neither.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- CreateTable
CREATE TABLE "Invite" (
    "token" TEXT NOT NULL,
    "places" INTEGER NOT NULL,
    "used" INTEGER NOT NULL DEFAULT 0,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "offAt" TIMESTAMPTZ,

    CONSTRAINT "Invite_pkey" PRIMARY KEY ("token")
);

ALTER TABLE "Invite" ADD CONSTRAINT "Invite_token_check" CHECK ("token" ~ '^[A-Za-z0-9_-]{22}$');
ALTER TABLE "Invite" ADD CONSTRAINT "Invite_places_check" CHECK ("places" BETWEEN 1 AND 100 AND "used" BETWEEN 0 AND "places");

-- AlterTable
ALTER TABLE "User" ADD COLUMN "waitingSince" TIMESTAMPTZ;

COMMIT;
