-- Put the Worker before our AI wrote makers' languages live again first, and run this after.
-- It refuses while money is set aside for a language. One older than 15 minutes is a call that was lost, and the next AI call that costs money
-- counts it as spent. With no such call coming, add its micros to its month in "AiBudget" before deleting it, never only delete it.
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
