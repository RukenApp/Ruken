-- Put the Worker before "Emails we send" live again first, and run this after: deleting an account clears this table. What people
-- picked is gone with it, so they are told what everyone is told if it comes back.
BEGIN;

SET LOCAL lock_timeout = '5s';

DROP TABLE "GameOut";

DROP TABLE "PlayerNotices";

COMMIT;
