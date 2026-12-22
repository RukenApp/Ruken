BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "StaffHowToSuggestion", "StaffHowTo", "StaffPractice", "StaffLookOver", "StaffAway", "StaffNote", "StaffSwitch", "StaffAsk" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "StaffHowToSuggestion") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffHowToSuggestion" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffHowTo") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffHowTo" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffPractice") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffPractice" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffLookOver") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffLookOver" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffAway") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffAway" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffNote") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffNote" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffSwitch") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffSwitch" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffAsk") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffAsk" holds rows';
  END IF;
END $$;

DROP TABLE "StaffHowToSuggestion";
DROP TABLE "StaffHowTo";
DROP TABLE "StaffPractice";
DROP TABLE "StaffLookOver";
DROP TABLE "StaffAway";
DROP TABLE "StaffNote";
DROP TABLE "StaffSwitch";
DROP TABLE "StaffAsk";
DROP TYPE "SuggestionState";
DROP TYPE "AskAnswer";

COMMIT;
