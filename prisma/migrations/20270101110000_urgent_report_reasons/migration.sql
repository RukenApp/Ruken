-- Three more reasons to report a game or a page, for what can't wait. Only adds: Postgres cannot drop an enum value.

BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TYPE "ReportReason" ADD VALUE 'child_harm';
ALTER TYPE "ReportReason" ADD VALUE 'private_picture';
ALTER TYPE "ReportReason" ADD VALUE 'danger';

COMMIT;
