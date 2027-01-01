-- Which Terms a person agreed to, and when. Null for whoever joined before Ruken kept it: they are asked once.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "termsVersion" TEXT,
ADD COLUMN "termsAgreedAt" TIMESTAMPTZ;

COMMIT;
