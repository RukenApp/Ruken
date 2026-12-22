BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "ModerationNotice", "Appeal", "HeldPost", "MediaCheck", "PageTakedown", "BannedPhone", "AccountHold", "AccountStrike" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "ModerationNotice") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "ModerationNotice" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "Appeal") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "Appeal" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "HeldPost") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "HeldPost" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MediaCheck") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "MediaCheck" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PageTakedown") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "PageTakedown" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "BannedPhone") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "BannedPhone" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AccountHold") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "AccountHold" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AccountStrike") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "AccountStrike" holds rows';
  END IF;
END $$;

DROP TABLE "ModerationNotice";
DROP TABLE "Appeal";
DROP TABLE "HeldPost";
DROP TABLE "MediaCheck";
DROP TABLE "PageTakedown";
DROP TABLE "BannedPhone";
DROP TABLE "AccountHold";
DROP TABLE "AccountStrike";
DROP TYPE "ModerationNoticeKind";
DROP TYPE "AppealDecision";
DROP TYPE "HeldPostDecision";
DROP TYPE "HeldPostKind";
DROP TYPE "MediaState";
DROP TYPE "MediaKind";
DROP TYPE "HoldKind";
DROP TYPE "StrikeReason";

COMMIT;
