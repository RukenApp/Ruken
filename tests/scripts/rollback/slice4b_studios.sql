-- Put the Worker before studios live again first, and run this after. From this migration on, the Worker clears a person's teams as their
-- account goes, so without these tables nobody could have their account removed. It refuses while any studio exists: its account would be
-- left with games that nobody could reach.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "Studio", "StudioMember", "StudioInvite" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "Studio") THEN
    RAISE EXCEPTION 'slice4b rollback refused: "Studio" holds rows';
  END IF;
END $$;

DROP TABLE "StudioInvite";

DROP TABLE "StudioMember";

DROP TABLE "Studio";

DROP TYPE "StudioRole";

COMMIT;
