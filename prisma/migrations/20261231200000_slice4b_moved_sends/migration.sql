-- When a game moved to a studio whose new files on GitHub are sent by themselves, so files from before the move wait for someone to send them.
-- The Worker before it leaves the column alone, and the rollback of the history (slice4b_history_keys.sql) takes it out with its table.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "GitHubSeen" ADD COLUMN     "movedAt" TIMESTAMPTZ;

COMMIT;
