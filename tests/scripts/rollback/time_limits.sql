-- Any version of the Worker runs with or without these limits, so this can go in at any time.
BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I RESET statement_timeout', current_database());
  EXECUTE format('ALTER DATABASE %I RESET idle_in_transaction_session_timeout', current_database());
END $$;

COMMIT;
