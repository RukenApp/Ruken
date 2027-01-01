-- Takes the two indexes by time away again. No version of the app needs them: without them it is only slower.
BEGIN;

SET LOCAL lock_timeout = '5s';

DROP INDEX IF EXISTS "PlayBeat_receivedAt_sessionId_idx";
DROP INDEX IF EXISTS "RateLimit_lastRequest_idx";

COMMIT;
