-- The database ends what runs too long, also once whoever asked has gone: a query after 30 seconds, waiting for a lock
-- included, and a transaction that is held open and does nothing after 2 minutes (moving a locked file may take one).
-- These are the database's defaults, so every new connection gets them, through Hyperdrive too. No table changes.
-- A migration that needs longer says so itself: SET LOCAL statement_timeout = '10min' after its BEGIN. pg_dump sets its own.
-- Only the database's owner may set them. Anyone else gets a warning and the deploy goes on.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/time_limits.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF (SELECT pg_has_role(datdba, 'MEMBER') FROM pg_database WHERE datname = current_database()) THEN
    EXECUTE format('ALTER DATABASE %I SET statement_timeout = %L', current_database(), '30s');
    EXECUTE format('ALTER DATABASE %I SET idle_in_transaction_session_timeout = %L', current_database(), '2min');
  ELSE
    RAISE WARNING 'time_limits: only the owner of this database can set its limits, so it has none';
  END IF;
END $$;

COMMIT;
