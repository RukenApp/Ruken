BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "DisputeFightState" AS ENUM ('sending', 'unsure', 'done', 'too_late', 'never');

CREATE TABLE "DisputeFight" (
    "id" TEXT NOT NULL,
    "disputeId" TEXT NOT NULL,
    "state" "DisputeFightState" NOT NULL DEFAULT 'sending',
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "DisputeFight_pkey" PRIMARY KEY ("id")
);

-- A dispute has one answer at a time that the provider may have and nobody is sure of.
CREATE UNIQUE INDEX "DisputeFight_open_key" ON "DisputeFight"("disputeId") WHERE "state" IN ('sending', 'unsure');

ALTER TABLE "DisputeFight" ADD CONSTRAINT "DisputeFight_disputeId_fkey" FOREIGN KEY ("disputeId") REFERENCES "MoneyDispute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TRIGGER "DisputeFight_forward_only" BEFORE UPDATE OR DELETE ON "DisputeFight"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('DisputeFight',
        'sending>unsure sending>done sending>too_late sending>never unsure>done unsure>never', '');

CREATE TRIGGER "DisputeFight_forward_only_truncate" BEFORE TRUNCATE ON "DisputeFight"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('DisputeFight');

COMMIT;
