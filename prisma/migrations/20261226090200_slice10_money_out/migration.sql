BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "PayoutWayKind" AS ENUM ('bank', 'usdc');

CREATE TYPE "PayoutCheck" AS ENUM ('none', 'waiting', 'passed', 'failed');

CREATE TYPE "TaxPlace" AS ENUM ('us', 'other');

CREATE TYPE "TaxState" AS ENUM ('none', 'done', 'fix');

CREATE TYPE "PayRunKind" AS ENUM ('makers', 'ruken');

CREATE TYPE "PayRunState" AS ENUM ('asked', 'approved', 'done', 'stopped');

CREATE TYPE "PayoutState" AS ENUM ('ready', 'left_out', 'sending', 'sent', 'paid', 'failed', 'returned');

CREATE TYPE "PayoutCallKind" AS ENUM ('send', 'find', 'written');

CREATE TYPE "MoneyHoldState" AS ENUM ('held', 'paid', 'fake');

CREATE TABLE "PayoutWay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "PayoutWayKind" NOT NULL,
    "token" TEXT,
    "address" TEXT,
    "network" TEXT,
    "last4" TEXT NOT NULL,
    "country" TEXT,
    "addedAt" TIMESTAMPTZ NOT NULL,
    "refusedAt" TIMESTAMPTZ,
    "confirmAskedAt" TIMESTAMPTZ,
    "confirmedAt" TIMESTAMPTZ,

    CONSTRAINT "PayoutWay_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PayoutPerson" (
    "userId" TEXT NOT NULL,
    "check" "PayoutCheck" NOT NULL DEFAULT 'none',
    "checkAt" TIMESTAMPTZ,
    "taxWhere" "TaxPlace",
    "tax" "TaxState" NOT NULL DEFAULT 'none',
    "taxAt" TIMESTAMPTZ,

    CONSTRAINT "PayoutPerson_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "PayRun" (
    "id" TEXT NOT NULL,
    "kind" "PayRunKind" NOT NULL,
    "period" TEXT NOT NULL,
    "state" "PayRunState" NOT NULL DEFAULT 'asked',
    "askId" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "totalCents" BIGINT NOT NULL,
    "listHash" TEXT NOT NULL,
    "startsOn" DATE NOT NULL,
    "why" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL,
    "approvedAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "PayRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Payout" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "userId" TEXT,
    "wayId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "sentCents" INTEGER,
    "state" "PayoutState" NOT NULL DEFAULT 'ready',
    "turn" INTEGER NOT NULL DEFAULT 0,
    "providerId" TEXT,
    "reason" TEXT,
    "sendingAt" TIMESTAMPTZ,
    "sentAt" TIMESTAMPTZ,
    "paidAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Payout_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PayoutCall" (
    "id" TEXT NOT NULL,
    "payoutId" TEXT NOT NULL,
    "what" "PayoutCallKind" NOT NULL,
    "answer" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PayoutCall_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MoneyHold" (
    "id" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "gameId" TEXT,
    "cents" INTEGER NOT NULL,
    "says" TEXT NOT NULL,
    "state" "MoneyHoldState" NOT NULL DEFAULT 'held',
    "byId" TEXT NOT NULL,
    "askId" TEXT,
    "at" TIMESTAMPTZ NOT NULL,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "MoneyHold_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MoneyHoldPart" (
    "holdId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,

    CONSTRAINT "MoneyHoldPart_pkey" PRIMARY KEY ("holdId", "userId")
);

CREATE TABLE "RukenReserve" (
    "id" TEXT NOT NULL,
    "costsCents" BIGINT NOT NULL,
    "backCents" BIGINT NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "RukenReserve_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RukenWay" (
    "id" TEXT NOT NULL,
    "kind" "PayoutWayKind" NOT NULL,
    "token" TEXT,
    "address" TEXT,
    "network" TEXT,
    "last4" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "RukenWay_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MoneyLeaving" (
    "userId" TEXT NOT NULL,
    "lastDay" DATE NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MoneyLeaving_pkey" PRIMARY KEY ("userId")
);

CREATE INDEX "PayoutWay_userId_addedAt_idx" ON "PayoutWay"("userId", "addedAt");

-- A month has one payday that wasn't stopped, and Ruken has one open cash-out.
CREATE UNIQUE INDEX "PayRun_makers_key" ON "PayRun"("period") WHERE "kind" = 'makers' AND "state" <> 'stopped';

CREATE UNIQUE INDEX "PayRun_ruken_key" ON "PayRun"("kind") WHERE "kind" = 'ruken' AND "state" IN ('asked', 'approved');

CREATE UNIQUE INDEX "Payout_runId_userId_key" ON "Payout"("runId", "userId");

-- A person has one payout that is still to go out or on its way out.
CREATE UNIQUE INDEX "Payout_open_key" ON "Payout"("userId") WHERE "state" IN ('ready', 'sending');

-- A payout with no person is Ruken's own, and a cash-out is one payout.
CREATE UNIQUE INDEX "Payout_ruken_key" ON "Payout"("runId") WHERE "userId" IS NULL;

CREATE UNIQUE INDEX "Payout_providerId_key" ON "Payout"("providerId");

CREATE INDEX "Payout_state_sendingAt_idx" ON "Payout"("state", "sendingAt");

CREATE INDEX "PayoutCall_payoutId_at_idx" ON "PayoutCall"("payoutId", "at");

CREATE INDEX "MoneyHold_state_idx" ON "MoneyHold"("state");

CREATE INDEX "MoneyHold_studioUserId_period_idx" ON "MoneyHold"("studioUserId", "period");

-- `Game` before `User`, the order in which deleting an account locks them.
ALTER TABLE "MoneyHold" ADD CONSTRAINT "MoneyHold_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHold" ADD CONSTRAINT "MoneyHold_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldPart" ADD CONSTRAINT "MoneyHoldPart_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldPart" ADD CONSTRAINT "MoneyHoldPart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PayoutWay" ADD CONSTRAINT "PayoutWay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PayoutPerson" ADD CONSTRAINT "PayoutPerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payout" ADD CONSTRAINT "Payout_runId_fkey" FOREIGN KEY ("runId") REFERENCES "PayRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payout" ADD CONSTRAINT "Payout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PayoutCall" ADD CONSTRAINT "PayoutCall_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyLeaving" ADD CONSTRAINT "MoneyLeaving_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A bank is the provider's token. A wallet is an address and its network.
ALTER TABLE "PayoutWay" ADD CONSTRAINT "PayoutWay_way_check"
    CHECK (CASE "kind" WHEN 'bank' THEN "token" IS NOT NULL AND num_nonnulls("address", "network") = 0
        ELSE "token" IS NULL AND num_nulls("address", "network") = 0 END);

ALTER TABLE "RukenWay" ADD CONSTRAINT "RukenWay_way_check"
    CHECK (CASE "kind" WHEN 'bank' THEN "token" IS NOT NULL AND num_nonnulls("address", "network") = 0
        ELSE "token" IS NULL AND num_nulls("address", "network") = 0 END);

ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- Nobody approves a run that pays nobody.
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_totals_check"
    CHECK ("count" > 0 AND "totalCents" > 0);

ALTER TABLE "Payout" ADD CONSTRAINT "Payout_cents_check"
    CHECK ("cents" > 0);

-- `cents` is what was listed and `sentCents` what was sent. It is never more, and it is there from `sending` on.
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_sentCents_check"
    CHECK (("sentCents" IS NULL) = ("state" IN ('ready', 'left_out')) AND "sentCents" > 0 AND "sentCents" <= "cents");

-- The provider had it, so the provider's own id for it is known.
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_providerId_check"
    CHECK ("providerId" IS NOT NULL OR "state" NOT IN ('sent', 'paid', 'returned'));

ALTER TABLE "MoneyHold" ADD CONSTRAINT "MoneyHold_cents_check"
    CHECK ("cents" > 0);

ALTER TABLE "MoneyHold" ADD CONSTRAINT "MoneyHold_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

ALTER TABLE "MoneyHoldPart" ADD CONSTRAINT "MoneyHoldPart_cents_check"
    CHECK ("cents" > 0);

ALTER TABLE "RukenReserve" ADD CONSTRAINT "RukenReserve_cents_check"
    CHECK ("costsCents" >= 0 AND "backCents" >= 0);

-- Where someone is paid is never edited: a new way is a new row. Only what was asked about it, or came of it, is filled in.
CREATE FUNCTION "PayoutWay_fixed"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may constant text[] := ARRAY['refusedAt', 'confirmAskedAt', 'confirmedAt'];
BEGIN
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'way to be paid % is not edited, only replaced', OLD."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "PayoutWay_fixed" BEFORE UPDATE ON "PayoutWay"
    FOR EACH ROW EXECUTE FUNCTION "PayoutWay_fixed"();

CREATE TRIGGER "PayRun_forward_only" BEFORE UPDATE OR DELETE ON "PayRun"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('PayRun',
        'asked>approved asked>stopped approved>done approved>stopped',
        'why approvedAt endedAt');

CREATE TRIGGER "PayRun_forward_only_truncate" BEFORE TRUNCATE ON "PayRun"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PayRun');

-- Money can come back after it was handed over, and a payout that failed can turn out to have gone.
CREATE TRIGGER "Payout_forward_only" BEFORE UPDATE OR DELETE ON "Payout"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('Payout',
        'ready>left_out ready>sending sending>sent sending>failed sent>paid sent>failed sent>returned paid>returned failed>sent returned>sent',
        'sentCents turn providerId reason sendingAt sentAt paidAt endedAt');

CREATE TRIGGER "Payout_forward_only_truncate" BEFORE TRUNCATE ON "Payout"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('Payout');

-- A payday pays people, and a cash-out pays Ruken.
CREATE FUNCTION "Payout_person"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    run_kind "PayRunKind";
BEGIN
    SELECT "kind" INTO run_kind FROM "PayRun" WHERE "id" = NEW."runId";
    IF (run_kind = 'makers') = (NEW."userId" IS NULL) THEN
        RAISE EXCEPTION 'payout %: a makers run pays a person, and a ruken run pays none', NEW."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Payout_person" BEFORE INSERT ON "Payout"
    FOR EACH ROW EXECUTE FUNCTION "Payout_person"();

-- What was sent and the provider's id for it are filled in once. A payout that failed can still get them when it turns out to have gone.
CREATE FUNCTION "Payout_written_once"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD."sentCents" <> coalesce(NEW."sentCents", 0) OR OLD."providerId" <> coalesce(NEW."providerId", '') THEN
        RAISE EXCEPTION 'payout %: the sum sent and the provider id are written once', OLD."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Payout_written_once" BEFORE UPDATE ON "Payout"
    FOR EACH ROW EXECUTE FUNCTION "Payout_written_once"();

CREATE TRIGGER "MoneyHold_forward_only" BEFORE UPDATE OR DELETE ON "MoneyHold"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('MoneyHold',
        'held>paid held>fake',
        'askId endedAt');

CREATE TRIGGER "MoneyHold_forward_only_truncate" BEFORE TRUNCATE ON "MoneyHold"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyHold');

CREATE TRIGGER "PayoutCall_append_only" BEFORE UPDATE OR DELETE ON "PayoutCall"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('PayoutCall');

CREATE TRIGGER "PayoutCall_append_only_truncate" BEFORE TRUNCATE ON "PayoutCall"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PayoutCall');

CREATE TRIGGER "MoneyHoldPart_append_only" BEFORE UPDATE OR DELETE ON "MoneyHoldPart"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyHoldPart');

CREATE TRIGGER "MoneyHoldPart_append_only_truncate" BEFORE TRUNCATE ON "MoneyHoldPart"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyHoldPart');

-- The parts of a hold add up to it. They go in one row at a time, so this waits for COMMIT.
-- TG_ARGV[0] names the column that holds the hold's id.
CREATE FUNCTION "MoneyHold_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    hold_id text := to_jsonb(NEW) ->> TG_ARGV[0];
    held bigint;
    total bigint;
BEGIN
    SELECT "cents" INTO held FROM "MoneyHold" WHERE "id" = hold_id;
    SELECT coalesce(sum("cents"), 0) INTO total FROM "MoneyHoldPart" WHERE "holdId" = hold_id;
    IF total <> held THEN
        RAISE EXCEPTION 'hold % is for %, and its parts add up to %', hold_id, held, total
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "MoneyHold_whole" AFTER INSERT ON "MoneyHold"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "MoneyHold_whole"('id');

CREATE CONSTRAINT TRIGGER "MoneyHoldPart_whole" AFTER INSERT ON "MoneyHoldPart"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "MoneyHold_whole"('holdId');

CREATE TRIGGER "RukenReserve_append_only" BEFORE UPDATE OR DELETE ON "RukenReserve"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('RukenReserve');

CREATE TRIGGER "RukenReserve_append_only_truncate" BEFORE TRUNCATE ON "RukenReserve"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('RukenReserve');

CREATE TRIGGER "RukenWay_append_only" BEFORE UPDATE OR DELETE ON "RukenWay"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('RukenWay');

CREATE TRIGGER "RukenWay_append_only_truncate" BEFORE TRUNCATE ON "RukenWay"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('RukenWay');

CREATE TRIGGER "MoneyLeaving_append_only" BEFORE UPDATE OR DELETE ON "MoneyLeaving"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyLeaving');

CREATE TRIGGER "MoneyLeaving_append_only_truncate" BEFORE TRUNCATE ON "MoneyLeaving"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyLeaving');

COMMIT;
