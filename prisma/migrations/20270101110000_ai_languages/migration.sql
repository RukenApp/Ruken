-- Money can be set aside for our AI to write a maker's page in another language: one more lane, `languages`, so its check is written again.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "AiHold" DROP CONSTRAINT "AiHold_lane_check";

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_lane_check"
    CHECK ("lane" IN ('words', 'pictures', 'staff', 'help', 'languages'));

COMMIT;
