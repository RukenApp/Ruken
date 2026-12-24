-- Slice 10 goes back newest first: `slice10_money_reads`, `slice10_held_accounts`, `slice10_dispute_fight`, this file, then `slice10_money_shares`, then `slice10_money_in`. None of them touches a money table
-- that was here before, so once a real entry is posted the way back is the older Worker, and the journal keeps what happened.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "MoneyLeaving", "RukenWay", "RukenReserve", "MoneyHoldPart", "MoneyHold", "PayoutCall", "Payout", "PayRun", "PayoutPerson", "PayoutWay" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "MoneyLeaving") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyLeaving" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "RukenWay") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "RukenWay" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "RukenReserve") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "RukenReserve" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyHoldPart") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyHoldPart" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyHold") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyHold" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PayoutCall") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "PayoutCall" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "Payout") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "Payout" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PayRun") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "PayRun" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PayoutPerson") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "PayoutPerson" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PayoutWay") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "PayoutWay" holds rows';
  END IF;
END $$;

DROP TABLE "MoneyLeaving";
DROP TABLE "RukenWay";
DROP TABLE "RukenReserve";
DROP TABLE "MoneyHoldPart";
DROP TABLE "MoneyHold";
DROP TABLE "PayoutCall";
DROP TABLE "Payout";
DROP TABLE "PayRun";
DROP TABLE "PayoutPerson";
DROP TABLE "PayoutWay";
DROP FUNCTION "MoneyHold_whole"();
DROP FUNCTION "Payout_written_once"();
DROP FUNCTION "Payout_person"();
DROP FUNCTION "PayoutWay_fixed"();
DROP TYPE "MoneyHoldState";
DROP TYPE "PayoutCallKind";
DROP TYPE "PayoutState";
DROP TYPE "PayRunState";
DROP TYPE "PayRunKind";
DROP TYPE "TaxState";
DROP TYPE "TaxPlace";
DROP TYPE "PayoutCheck";
DROP TYPE "PayoutWayKind";

COMMIT;
