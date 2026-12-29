-- Put the Worker before it live again first, and run this after: from this migration on, the Worker reads the column with every signed-in
-- page. Which language each person picked is gone. Their browsers still have it in a cookie.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "User" DROP COLUMN "language";

COMMIT;
