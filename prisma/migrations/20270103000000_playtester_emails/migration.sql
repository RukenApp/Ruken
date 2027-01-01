-- Whether a maker is emailed when someone asks to playtest their game. One new column, on until they turn it off, but off for whoever
-- already has off every one that Ruken could send them: `reports` and `checks`, with `oks` and `team` for a studio's Owner. The others were
-- out of sight, so nobody could turn them off.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/playtester_emails.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "MakerNotices" ADD COLUMN "playtesters" BOOLEAN NOT NULL DEFAULT true;

UPDATE "MakerNotices" SET "playtesters" = false
WHERE NOT ("reports" OR "checks") AND (
  NOT ("oks" OR "team")
  OR NOT EXISTS (SELECT 1 FROM "StudioMember" m WHERE m."userId" = "MakerNotices"."userId" AND m.role = 'owner')
);

COMMIT;
