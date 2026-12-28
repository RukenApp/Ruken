-- Put the Worker before slice 4b's deeper numbers live again first, and run this after. From then on the Worker clears a person's rows
-- here as their account goes, whether DEEPER_SINCE has a day or not. So without the tables nobody could have their account removed.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "PlayCame", "ClipDay" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "PlayCame") THEN
    RAISE EXCEPTION 'slice4b rollback refused: "PlayCame" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ClipDay") THEN
    RAISE EXCEPTION 'slice4b rollback refused: "ClipDay" holds rows';
  END IF;
END $$;

DROP TABLE "PlayCame";
DROP TABLE "ClipDay";
DROP TYPE "CameFrom";
DROP TYPE "PlayedOn";

COMMIT;
