-- Put the Worker before the try link live again first, and run this after. From this migration on, the Worker clears a game's link as its
-- maker's account goes, so without this table nobody could have their account removed.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- A link lasts 7 days and holds nothing else, so any that are there go with the table.
DROP TABLE "TryLink";

COMMIT;
