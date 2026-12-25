-- A person signs in with a phone number or an email address. The address needs no column of its own: it is "User"."email" with
-- "emailVerified" true, and everyone else keeps the stand-in address there. Only the list of people to tell when a country
-- opens held nothing but numbers. The older Worker always writes a number, so its rows still go in.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice11_email_sign_in.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "CountryWaitlist" ADD COLUMN     "email" TEXT,
ALTER COLUMN "phoneNumber" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "CountryWaitlist_email_countryCode_key" ON "CountryWaitlist"("email", "countryCode");

-- One way to reach each person, and an address written the one way it is looked up.
ALTER TABLE "CountryWaitlist"
    ADD CONSTRAINT "CountryWaitlist_reach_check" CHECK (num_nonnulls("phoneNumber", "email") = 1),
    ADD CONSTRAINT "CountryWaitlist_email_check" CHECK ("email" = lower("email") AND "email" ~ '^[^@[:space:]]+@[^@[:space:]]+$' AND length("email") <= 254);

COMMIT;
