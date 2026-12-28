-- Put the Worker before "Can edit" live again first, and run this after. From this migration on, the Worker reads and clears these with a
-- game and with a team, so it can't run without them. Whoever could edit sees numbers from then on, as they already do in the older
-- Worker. What they changed stays in its game, where an Owner can send it or take it back. Only who changed it, and what waited, is gone.
BEGIN;

SET LOCAL lock_timeout = '5s';

LOCK TABLE "StudioMember", "StudioInvite", "GameEdit", "OwnerAsk" IN ACCESS EXCLUSIVE MODE;

DROP TABLE "OwnerAsk";

DROP TABLE "GameEdit";

ALTER TABLE "StudioInvite" DROP COLUMN "edits";

ALTER TABLE "StudioMember" DROP COLUMN "edits";

COMMIT;
