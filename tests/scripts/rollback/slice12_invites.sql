-- Put the Worker before it live again first, and run this after: from this migration on, the Worker reads the column with every signed-in
-- page. The Worker before it knows no wait list, so everyone who waits is in from that moment, and every invite link stops working.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Their pages open too: they weren't listed while they waited.
UPDATE "MakerPage" SET "listed" = true FROM "User" WHERE "User"."id" = "MakerPage"."userId" AND "User"."waitingSince" IS NOT NULL;
ALTER TABLE "User" DROP COLUMN "waitingSince";
DROP TABLE "Invite";

COMMIT;
