-- A report on a chat that is over waits for a person too, also while its person has another chat open. So a chat that is over may have a
-- `waitsAt`. No older row breaks the wider rule, and the rollback of the help chat drops the table.
BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "RukenChat" DROP CONSTRAINT "RukenChat_state_check";

ALTER TABLE "RukenChat" ADD CONSTRAINT "RukenChat_state_check"
    CHECK (("state" NOT IN ('waiting', 'answered') OR "why" IS NOT NULL) AND ("state" = 'done') = ("doneAt" IS NOT NULL)
      AND ("state" <> 'helper' OR "why" IS NULL) AND ("state" <> 'waiting' OR "waitsAt" IS NOT NULL)
      AND ("waitsAt" IS NULL OR ("state" IN ('waiting', 'done') AND "why" IS NOT NULL)));

COMMIT;
