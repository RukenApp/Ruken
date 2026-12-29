-- What a maker is emailed about, and when they last were. One new table, and nothing older changes.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_notices.sql.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "MakerNotices" (
    "userId" TEXT NOT NULL,
    "help" BOOLEAN NOT NULL DEFAULT true,
    "reports" BOOLEAN NOT NULL DEFAULT true,
    "checks" BOOLEAN NOT NULL DEFAULT true,
    "oks" BOOLEAN NOT NULL DEFAULT true,
    "reviews" BOOLEAN NOT NULL DEFAULT true,
    "sales" BOOLEAN NOT NULL DEFAULT true,
    "team" BOOLEAN NOT NULL DEFAULT true,
    "talks" BOOLEAN NOT NULL DEFAULT false,
    "changedAt" TIMESTAMPTZ,
    "soonAt" TIMESTAMPTZ,
    "dailyAt" TIMESTAMPTZ,

    CONSTRAINT "MakerNotices_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "MakerNotices" ADD CONSTRAINT "MakerNotices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
