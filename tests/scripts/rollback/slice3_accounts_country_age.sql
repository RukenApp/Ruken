BEGIN;
ALTER TABLE "MakerPage"
    DROP CONSTRAINT "MakerPage_handle_check",
    ADD CONSTRAINT "MakerPage_handle_check"
        CHECK ("handle" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("handle") BETWEEN 3 AND 30);
DROP TABLE "AgeCheckAttempt", "CountryWaitlist";
DROP TYPE "AgeCheckStatus";
ALTER TABLE "User"
    DROP COLUMN "ageCheckTier", DROP COLUMN "ageVerifiedAt",
    DROP COLUMN "countryCode", DROP COLUMN "regionCode";
COMMIT;
