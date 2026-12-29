-- Put the Worker before versions to pick live again first, and run this after. It refuses while a game has one, even one that was
-- thrown away: its files would count as the game's own, and what staff answered about it can't be taken out of the record.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "GamePull", "GameEdition", "ListingCheck" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "GameEdition") THEN
    RAISE EXCEPTION 'slice4b rollback refused: a game has a version to pick';
  END IF;
  IF EXISTS (SELECT FROM "ListingCheck" WHERE "kind" = 'edition') THEN
    RAISE EXCEPTION 'slice4b rollback refused: staff answered about a version';
  END IF;
END $$;

ALTER TABLE "GamePull" DROP COLUMN "editionId";
DROP TABLE "GameEdition";

-- Postgres can't take a value out of a type, so the type is made again without it. A game's own languages came in first, so theirs stays.
ALTER TYPE "ListingKind" RENAME TO "ListingKind_old";
CREATE TYPE "ListingKind" AS ENUM ('extra', 'achievement', 'language');
ALTER TABLE "ListingCheck" ALTER COLUMN "kind" TYPE "ListingKind" USING "kind"::text::"ListingKind";
DROP TYPE "ListingKind_old";

COMMIT;
