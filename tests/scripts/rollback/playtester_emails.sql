-- Put the Worker before this switch live again first, and run this after. What people picked for it is gone with it.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "MakerNotices" DROP COLUMN "playtesters";

COMMIT;
