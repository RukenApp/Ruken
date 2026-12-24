-- The newest of Slice 10, so it goes back first. An index holds nothing of its own, so there are no rows to refuse.
BEGIN;

SET LOCAL lock_timeout = '5s';

DROP INDEX "Statement_document_idx";
DROP INDEX "Payout_userId_idx";
DROP INDEX "MoneyHoldPart_userId_idx";

COMMIT;
