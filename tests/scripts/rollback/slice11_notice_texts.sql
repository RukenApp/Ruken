-- Put the Worker before Slice 11 live again first, and run this after. From Slice 11 on, the Worker clears a person's rows here as
-- their account goes, so without these tables nobody could have their account removed.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "TextChoice", "TextStop" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "TextChoice") OR EXISTS (SELECT FROM "TextStop") THEN
    RAISE EXCEPTION 'slice11 rollback refused: "TextChoice" or "TextStop" holds rows';
  END IF;
END $$;

DROP TABLE "TextStop";

DROP TABLE "TextChoice";

DROP TYPE "TextChoiceBy";

DROP TYPE "NoticeTextKind";

COMMIT;
