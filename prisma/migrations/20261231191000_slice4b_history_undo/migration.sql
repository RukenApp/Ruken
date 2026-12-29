-- A line that is an undo says so itself, so it goes on saying it once the line it undid is a year old and gone.
-- The Worker before it leaves the column alone, and the rollback of the history (slice4b_history_keys.sql) takes it out with its table.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterTable
ALTER TABLE "GameChange" ADD COLUMN     "isUndo" BOOLEAN NOT NULL DEFAULT false;

UPDATE "GameChange" SET "isUndo" = true WHERE "undoesId" IS NOT NULL;

ALTER TABLE "GameChange" ADD CONSTRAINT "GameChange_undo_check" CHECK (CASE WHEN "isUndo" THEN "undoneAt" IS NULL ELSE "undoesId" IS NULL END);

COMMIT;
