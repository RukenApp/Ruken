-- Two indexes by time: what was played in the last week is counted without reading every play there ever was, and old
-- rate limits are cleaned away without reading them all. No table or row changes.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/time_indexes.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '10min';

CREATE INDEX "PlayBeat_receivedAt_sessionId_idx" ON "PlayBeat"("receivedAt", "sessionId");
CREATE INDEX "RateLimit_lastRequest_idx" ON "RateLimit"("lastRequest");

COMMIT;
