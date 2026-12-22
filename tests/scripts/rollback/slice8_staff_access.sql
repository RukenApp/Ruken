BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "StaffSession", "StaffCodeApp", "StaffTick", "StaffMember" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "StaffSession") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffSession" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffCodeApp") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffCodeApp" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffTick") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffTick" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "StaffMember") THEN
    RAISE EXCEPTION 'slice8 rollback refused: "StaffMember" holds rows';
  END IF;
END $$;

DROP TABLE "StaffSession";
DROP TABLE "StaffCodeApp";
DROP TABLE "StaffTick";
DROP TABLE "StaffMember";
DROP TYPE "StaffRoom";
DROP TYPE "StaffJob";

COMMIT;
