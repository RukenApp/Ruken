-- Slice 10a goes back newest first: `slice10a_creator_money`, this file, then `slice10a_playing_now` and `slice10a_clips`.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "CreatorPost", "StreamsStopped", "LiveStream", "ChannelAsk", "CreatorChannel" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "StreamsStopped") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "StreamsStopped" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "LiveStream") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "LiveStream" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ChannelAsk") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "ChannelAsk" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "CreatorChannel") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "CreatorChannel" holds rows';
  END IF;
END $$;

DROP TRIGGER "CreatorPost_stream_whole" ON "CreatorPost";
DROP FUNCTION "CreatorPost_stream_whole"();
DROP TABLE "StreamsStopped";
DROP TABLE "LiveStream";
DROP TABLE "ChannelAsk";
DROP TABLE "CreatorChannel";
DROP FUNCTION "StreamsStopped_moves"();
DROP FUNCTION "LiveStream_moves"();
DROP FUNCTION "LiveStream_starts"();
DROP FUNCTION "CreatorChannel_moves"();

COMMIT;
