-- Whether a player is emailed when a maker they follow puts up a new game. One new column, on until they turn it off, as the other two are.
-- Whoever turned both of those off wanted no emails, so they start with this one off too.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/follow_emails.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "PlayerNotices" ADD COLUMN "follow" BOOLEAN NOT NULL DEFAULT true;
UPDATE "PlayerNotices" SET "follow" = false WHERE NOT "playtest" AND NOT "wishlist";

-- The days that games came out were kept only while wishlist emails went. Without the older ones, a game that leaves Ruken and comes back
-- would be told of as new.
INSERT INTO "GameOut" ("gameId", "at") SELECT "id", "releasedAt" FROM "Game" WHERE "releasedAt" <= now() ON CONFLICT DO NOTHING;

COMMIT;
