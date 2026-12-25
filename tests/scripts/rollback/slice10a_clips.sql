-- Slice 10a goes back newest first: `slice10a_creator_money`, `slice10a_streams`, `slice10a_playing_now`, then this file.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "PostDay", "FanClipsOff", "CreatorNotice", "CreatorReport", "CreatorMark", "FanClipSent", "FanClip", "LockedPostDeleted", "CreatorPost" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "PostDay") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PostDay" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "FanClipsOff") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "FanClipsOff" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorNotice") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorNotice" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorReport") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorReport" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorMark") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorMark" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "FanClipSent") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "FanClipSent" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "FanClip") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "FanClip" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "LockedPostDeleted") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "LockedPostDeleted" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorPost") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorPost" holds rows';
  END IF;
END $$;

DROP TABLE "PostDay";
DROP TABLE "FanClipsOff";
DROP TABLE "CreatorNotice";
DROP TABLE "CreatorReport";
DROP TABLE "CreatorMark";
DROP TABLE "FanClipSent";
DROP TABLE "FanClip";
DROP TABLE "LockedPostDeleted";
DROP TABLE "CreatorPost";
DROP FUNCTION "FanClip_of_clip"();
DROP FUNCTION "FanClip_changes"();
DROP FUNCTION "LockedPostDeleted_locked"();
DROP FUNCTION "CreatorPost_moves"();
DROP FUNCTION "CreatorPost_starts"();
DROP TYPE "CreatorPostState";
DROP TYPE "CreatorPostKind";

COMMIT;
