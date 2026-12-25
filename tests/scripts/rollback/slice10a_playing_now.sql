-- Put the Worker before B1 live again first, and run this after. From B1 on, the Worker clears a maker's rows here as their account
-- goes, whether PULSE_SINCE has a day or not. So without the table nobody with a live game could have their account removed. Once
-- PULSE_SINCE has a day, each read of the feed names the table too. Before that day the feed never does.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "GamePulse" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "GamePulse") THEN
    RAISE EXCEPTION 'slice10a rollback refused: "GamePulse" holds rows';
  END IF;
END $$;

DROP TABLE "GamePulse";

COMMIT;
