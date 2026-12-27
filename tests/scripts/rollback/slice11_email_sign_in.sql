-- Put the Worker before email sign-in live again first, and run this after. It refuses while anyone waits for a country by email, and
-- while an account has no way in but an email: that Worker could never sign them in. Someone who also has a number keeps it.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "CountryWaitlist" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "CountryWaitlist" WHERE "email" IS NOT NULL) THEN
    RAISE EXCEPTION 'slice11 rollback refused: "CountryWaitlist" holds emails';
  END IF;
  IF EXISTS (SELECT FROM "User" WHERE "emailVerified" AND "phoneNumber" IS NULL) THEN
    RAISE EXCEPTION 'slice11 rollback refused: an account signs in with an email alone';
  END IF;
END $$;

ALTER TABLE "CountryWaitlist"
    DROP CONSTRAINT "CountryWaitlist_reach_check",
    DROP COLUMN "email",
    ALTER COLUMN "phoneNumber" SET NOT NULL;

COMMIT;
