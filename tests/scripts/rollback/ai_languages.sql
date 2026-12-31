-- Put the Worker before our AI wrote makers' languages live again first, and run this after.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the change.
LOCK TABLE "AiHold" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "AiHold" WHERE "lane" = 'languages') THEN
    RAISE EXCEPTION 'ai languages rollback refused: money is set aside for a language';
  END IF;
END $$;

ALTER TABLE "AiHold" DROP CONSTRAINT "AiHold_lane_check";

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_lane_check"
    CHECK ("lane" IN ('words', 'pictures', 'staff', 'help'));

COMMIT;
