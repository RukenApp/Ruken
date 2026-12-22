DO $$
BEGIN
  IF EXISTS (SELECT FROM "AiBudget") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "AiBudget" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AiSpotCheck") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "AiSpotCheck" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AiCall") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "AiCall" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffRecord") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffRecord" holds rows';
  END IF;
END $$;

DROP TRIGGER "AiCall_append_only_truncate" ON "AiCall";
DROP TRIGGER "AiCall_append_only" ON "AiCall";
DROP FUNCTION "AiCall_append_only"();
DROP TRIGGER "StaffRecord_append_only_truncate" ON "StaffRecord";
DROP TRIGGER "StaffRecord_append_only" ON "StaffRecord";
DROP FUNCTION "StaffRecord_append_only"();
DROP TABLE "AiBudget";
DROP TABLE "AiSpotCheck";
DROP TABLE "AiCall";
DROP TABLE "StaffRecord";
DROP TYPE "AiPort";
DROP TYPE "RecordActor";
