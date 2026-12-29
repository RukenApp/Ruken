-- Put the Worker before it live again first, and run this after: from this migration on, the Worker reads the column with every signed-in
-- page. The Worker before it knows no wait list, so everyone who waits is in from that moment, and every invite link stops working.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "User" DROP COLUMN "waitingSince";
DROP TABLE "Invite";

COMMIT;
