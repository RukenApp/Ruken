BEGIN;

SET LOCAL lock_timeout = '5s';

-- Whether the game was live, or the page listed, when staff took it down. A changed call puts it back as it was. A row from
-- before this, and one an older Worker writes, has no value, which reads as up.
ALTER TABLE "GameReview" ADD COLUMN "wasUp" BOOLEAN;

ALTER TABLE "PageTakedown" ADD COLUMN "wasUp" BOOLEAN;

COMMIT;
