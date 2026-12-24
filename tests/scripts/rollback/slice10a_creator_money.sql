-- Slice 10a goes back newest first: this file, then `slice10a_streams`, `slice10a_playing_now` and `slice10a_clips`.
-- Run it only once a release from before the creator pool's questions is live. Later ones read "PoolAsk" whenever a studio asks for new
-- shares, and in the hourly job, with every gate shut.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "CreatorQuestion", "CreatorHoldPlayer", "CreatorHold", "CreatorStatement", "CreatorLine", "PlayerCounted", "PoolVersion", "PoolAnswer", "PoolAsk", "PlayerBrought" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "CreatorQuestion") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorQuestion" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorHoldPlayer") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorHoldPlayer" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorHold") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorHold" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorStatement") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorStatement" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorLine") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorLine" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PlayerCounted") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PlayerCounted" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PoolVersion") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PoolVersion" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PoolAnswer") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PoolAnswer" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PoolAsk") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PoolAsk" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PlayerBrought") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "PlayerBrought" holds rows';
  END IF;
END $$;

DROP TABLE "CreatorQuestion";
DROP TABLE "CreatorHoldPlayer";
DROP TABLE "CreatorHold";
DROP TABLE "CreatorStatement";
DROP TABLE "CreatorLine";
DROP TABLE "PlayerCounted";
DROP TABLE "PoolVersion";
DROP TABLE "PoolAnswer";
DROP TABLE "PoolAsk";
DROP TABLE "PlayerBrought";
DROP FUNCTION "CreatorHold_whole"();
DROP FUNCTION "CreatorHoldPlayer_fits"();
DROP FUNCTION "CreatorLine_fits"();
DROP FUNCTION "PlayerCounted_fits"();
DROP FUNCTION "PlayerCounted_open_period"();
DROP FUNCTION "PoolAsk_whole"();
DROP FUNCTION "PoolVersion_whole"();
DROP FUNCTION "PoolAnswer_open"();
DROP TYPE "CreatorLineKind";
DROP TYPE "PoolReply";
DROP TYPE "PoolAskState";

COMMIT;
