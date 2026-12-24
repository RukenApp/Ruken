BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "GameStoreOff", "ListingCheck", "ExtraPurchase", "ExtraCheckout", "ExtraDraft", "GameExtra" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "GameStoreOff") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "GameStoreOff" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ListingCheck") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "ListingCheck" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ExtraPurchase") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "ExtraPurchase" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ExtraCheckout") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "ExtraCheckout" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "ExtraDraft") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "ExtraDraft" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "GameExtra") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "GameExtra" holds rows';
  END IF;
END $$;

DROP TABLE "GameStoreOff";
DROP TABLE "ListingCheck";
DROP TABLE "ExtraPurchase";
DROP TABLE "ExtraCheckout";
DROP TABLE "ExtraDraft";
DROP TABLE "GameExtra";
DROP TYPE "ListingDecision";
DROP TYPE "ListingKind";
DROP TYPE "ExtraCheckoutState";
DROP TYPE "ExtraKind";

COMMIT;
