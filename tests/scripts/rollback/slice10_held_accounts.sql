-- The newest of Slice 10, so it goes back before `slice10_money_out`, whose holds it names.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "MoneyHoldAccount", "MoneyHoldCover" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "MoneyHoldAccount") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyHoldAccount" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "MoneyHoldCover") THEN
    RAISE EXCEPTION 'slice10 rollback refused: "MoneyHoldCover" holds rows';
  END IF;
END $$;

DROP TABLE "MoneyHoldAccount";
DROP TABLE "MoneyHoldCover";
DROP FUNCTION "MoneyHoldAccount_whole"();

COMMIT;
