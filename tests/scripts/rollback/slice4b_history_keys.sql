-- Put the Worker before the history and the keys with a role live again first, and run this after. From this migration on, the Worker writes
-- a line with every change to a game, so it can't run without them. Every helper's key stops working, and the history is gone. Nothing that
-- was changed in a game changes back.
BEGIN;

SET LOCAL lock_timeout = '5s';

LOCK TABLE "ComputerSignIn", "GameChange", "HelperKey", "GitHubSend", "GitHubSeen" IN ACCESS EXCLUSIVE MODE;

DROP TABLE "GitHubSeen";

DROP TABLE "GitHubSend";

DROP TABLE "HelperKey";

DROP TABLE "GameChange";

DROP TYPE "ChangeKind";

DELETE FROM "ComputerSignIn" WHERE "answer" = 'role';

DROP INDEX "ComputerSignIn_helperOfId_idx";

ALTER TABLE "ComputerSignIn" DROP CONSTRAINT "ComputerSignIn_role_check", DROP COLUMN "helperOfId", DROP COLUMN "makerId", DROP COLUMN "role", DROP COLUMN "edits";

COMMIT;
