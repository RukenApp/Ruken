-- Whether a player is emailed when a maker they follow puts up a new game. One new column, on until they turn it off, as the other two are.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/follow_emails.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "PlayerNotices" ADD COLUMN "follow" BOOLEAN NOT NULL DEFAULT true;

COMMIT;
