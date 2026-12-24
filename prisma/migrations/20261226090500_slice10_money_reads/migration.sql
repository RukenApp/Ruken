-- One index for each table that is read by person and had none. These tables are new or small, and making an index holds writes to a table
-- until it is there.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Whose statements someone may read is in the document, under `people`. This answers `"document" @> '{"people":[{"userId":"…"}]}'` only.
CREATE INDEX "Statement_document_idx" ON "Statement" USING GIN ("document" jsonb_path_ops);

CREATE INDEX "Payout_userId_idx" ON "Payout"("userId");

CREATE INDEX "MoneyHoldPart_userId_idx" ON "MoneyHoldPart"("userId");

COMMIT;
