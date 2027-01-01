-- Put the Worker before it live again first, and run this after: from this migration on, the Worker reads which studio each sign-in uses with every
-- page. Everyone is themselves again, and who did what as a studio is gone. What a studio followed, liked and saved stays its own.
BEGIN;

SET LOCAL lock_timeout = '5s';

LOCK TABLE "Session", "StudioAct" IN ACCESS EXCLUSIVE MODE;

DROP TABLE "StudioAct";

DROP TYPE "StudioActKind";

ALTER TABLE "Session" DROP COLUMN "usingId";

COMMIT;
