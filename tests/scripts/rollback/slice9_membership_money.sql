-- Slice 9 goes back newest first: this file, then `slice9_store`, then `slice9_kit`, whose `DraftState` the store uses.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "MembershipRefund", "MembershipRefundIntent", "MembershipCharge" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "MembershipRefund") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "MembershipRefund" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MembershipRefundIntent") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "MembershipRefundIntent" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MembershipCharge") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "MembershipCharge" holds rows';
  END IF;
END $$;

DROP TABLE "MembershipRefund";
DROP TABLE "MembershipRefundIntent";
DROP TABLE "MembershipCharge";

COMMIT;
