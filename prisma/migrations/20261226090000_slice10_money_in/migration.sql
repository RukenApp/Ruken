BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "MoneyInKind" AS ENUM ('extra', 'membership');

CREATE TYPE "MoneyBackKind" AS ENUM ('refund', 'dispute', 'reversed');

CREATE TYPE "StudioLineKind" AS ENUM ('fan', 'fan_back', 'dispute', 'dispute_back', 'fix');

CREATE TYPE "MoneyDisputeState" AS ENUM ('open', 'answered', 'won', 'lost');

CREATE TYPE "DisputeAnswer" AS ENUM ('fight', 'give_back');

CREATE TABLE "MoneyIn" (
    "id" TEXT NOT NULL,
    "kind" "MoneyInKind" NOT NULL,
    "sourceId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "gameId" TEXT,
    "makerUserId" TEXT,
    "period" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "taxCents" INTEGER NOT NULL,
    "feeCents" INTEGER NOT NULL,
    "makersCents" INTEGER NOT NULL,
    "rukenCents" INTEGER NOT NULL,
    "rules" INTEGER NOT NULL,
    "laterUntil" DATE,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MoneyIn_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MoneyBack" (
    "id" TEXT NOT NULL,
    "moneyInId" TEXT NOT NULL,
    "turn" INTEGER NOT NULL,
    "kind" "MoneyBackKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "taxCents" INTEGER NOT NULL,
    "makersCents" INTEGER NOT NULL,
    "fanCents" INTEGER NOT NULL,
    "rukenCents" INTEGER NOT NULL,
    "lostCents" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MoneyBack_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudioLine" (
    "id" TEXT NOT NULL,
    "makerUserId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "kind" "StudioLineKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "gameId" TEXT,
    "says" TEXT,
    "aboutPeriod" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "StudioLine_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MoneyDispute" (
    "id" TEXT NOT NULL,
    "providerDisputeId" TEXT NOT NULL,
    "moneyInId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "feeCents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "respondBy" TIMESTAMPTZ NOT NULL,
    "state" "MoneyDisputeState" NOT NULL DEFAULT 'open',
    "turn" INTEGER NOT NULL DEFAULT 0,
    "answer" "DisputeAnswer",
    "openedAt" TIMESTAMPTZ NOT NULL,
    "answeredAt" TIMESTAMPTZ,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "MoneyDispute_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MonthCheck" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "oursCents" BIGINT NOT NULL,
    "theirsCents" BIGINT NOT NULL,
    "waitingCents" BIGINT NOT NULL,
    "waitingBackCents" BIGINT NOT NULL,
    "goneCents" BIGINT NOT NULL,
    "backCents" BIGINT NOT NULL,
    "entries" INTEGER NOT NULL,
    "differences" JSONB NOT NULL,
    "agrees" BOOLEAN NOT NULL,
    "byId" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MonthCheck_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MoneyIn_kind_sourceId_key" ON "MoneyIn"("kind", "sourceId");

CREATE UNIQUE INDEX "MoneyIn_paymentId_key" ON "MoneyIn"("paymentId");

CREATE INDEX "MoneyIn_makerUserId_period_idx" ON "MoneyIn"("makerUserId", "period");

CREATE INDEX "MoneyIn_period_idx" ON "MoneyIn"("period");

CREATE UNIQUE INDEX "MoneyBack_moneyInId_turn_key" ON "MoneyBack"("moneyInId", "turn");

CREATE UNIQUE INDEX "StudioLine_kind_refId_key" ON "StudioLine"("kind", "refId");

CREATE INDEX "StudioLine_makerUserId_period_idx" ON "StudioLine"("makerUserId", "period");

CREATE UNIQUE INDEX "MoneyDispute_providerDisputeId_key" ON "MoneyDispute"("providerDisputeId");

CREATE INDEX "MoneyDispute_state_respondBy_idx" ON "MoneyDispute"("state", "respondBy");

CREATE INDEX "MonthCheck_period_at_idx" ON "MonthCheck"("period", "at");

ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_makerUserId_fkey" FOREIGN KEY ("makerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyBack" ADD CONSTRAINT "MoneyBack_moneyInId_fkey" FOREIGN KEY ("moneyInId") REFERENCES "MoneyIn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StudioLine" ADD CONSTRAINT "StudioLine_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StudioLine" ADD CONSTRAINT "StudioLine_makerUserId_fkey" FOREIGN KEY ("makerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyDispute" ADD CONSTRAINT "MoneyDispute_moneyInId_fkey" FOREIGN KEY ("moneyInId") REFERENCES "MoneyIn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The four parts are the whole price. Ruken's can be below zero, when the fee was more than the price.
ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_parts_check"
    CHECK ("cents" > 0 AND "taxCents" >= 0 AND "feeCents" >= 0 AND "makersCents" >= 0
        AND "taxCents" + "feeCents" + "makersCents" + "rukenCents" = "cents");

ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_sale_check"
    CHECK (("kind" = 'extra') = ("gameId" IS NOT NULL) AND ("kind" = 'extra') = ("makerUserId" IS NOT NULL));

ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_laterUntil_check"
    CHECK ("laterUntil" IS NULL OR "kind" = 'membership');

ALTER TABLE "MoneyIn" ADD CONSTRAINT "MoneyIn_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- One payment is given back on its odd turns, and a lost dispute is turned round on its even ones.
ALTER TABLE "MoneyBack" ADD CONSTRAINT "MoneyBack_turn_check"
    CHECK ("turn" >= 1 AND ("kind" = 'reversed') = ("turn" % 2 = 0));

ALTER TABLE "MoneyBack" ADD CONSTRAINT "MoneyBack_parts_check"
    CHECK ("cents" > 0 AND "taxCents" >= 0 AND "makersCents" >= 0 AND "fanCents" >= 0 AND "lostCents" >= 0
        AND "taxCents" + "makersCents" + "fanCents" + "rukenCents" + "lostCents" = "cents");

ALTER TABLE "MoneyBack" ADD CONSTRAINT "MoneyBack_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- Above zero is the maker's. A fix goes either way.
ALTER TABLE "StudioLine" ADD CONSTRAINT "StudioLine_cents_check"
    CHECK (CASE WHEN "kind" IN ('fan', 'dispute_back') THEN "cents" > 0 WHEN "kind" IN ('fan_back', 'dispute') THEN "cents" < 0 ELSE "cents" <> 0 END);

ALTER TABLE "StudioLine" ADD CONSTRAINT "StudioLine_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- A fix names the month it puts right: its own or an earlier one. No other line does.
ALTER TABLE "StudioLine" ADD CONSTRAINT "StudioLine_aboutPeriod_check"
    CHECK (CASE WHEN "kind" = 'fix' THEN "aboutPeriod" IS NOT NULL AND "aboutPeriod" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND "aboutPeriod" <= "period"
        ELSE "aboutPeriod" IS NULL END);

-- We answer a dispute at a moment.
ALTER TABLE "MoneyDispute" ADD CONSTRAINT "MoneyDispute_answered_check"
    CHECK (("answer" IS NULL) = ("answeredAt" IS NULL));

-- A check that lists a difference doesn't agree.
ALTER TABLE "MonthCheck" ADD CONSTRAINT "MonthCheck_agrees_check"
    CHECK (NOT "agrees" OR "differences" = '[]'::jsonb);

ALTER TABLE "MonthCheck" ADD CONSTRAINT "MonthCheck_period_check"
    CHECK ("period" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');

-- A final month's statements are made of these, so it takes no more of them, as it takes no more entries.
CREATE TRIGGER "MoneyIn_open_period" BEFORE INSERT ON "MoneyIn"
    FOR EACH ROW EXECUTE FUNCTION reject_entry_into_final_period();

CREATE TRIGGER "MoneyBack_open_period" BEFORE INSERT ON "MoneyBack"
    FOR EACH ROW EXECUTE FUNCTION reject_entry_into_final_period();

CREATE TRIGGER "StudioLine_open_period" BEFORE INSERT ON "StudioLine"
    FOR EACH ROW EXECUTE FUNCTION reject_entry_into_final_period();

-- A payment is given back once: its turns come one after the other, only a lost dispute is turned round, and no turn is for
-- more than was paid.
CREATE FUNCTION "MoneyBack_turns"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    last_kind "MoneyBackKind";
    paid integer;
BEGIN
    SELECT "kind" INTO last_kind FROM "MoneyBack" WHERE "moneyInId" = NEW."moneyInId" AND "turn" = NEW."turn" - 1;
    SELECT "cents" INTO paid FROM "MoneyIn" WHERE "id" = NEW."moneyInId";
    IF NEW."turn" > 1 AND last_kind IS NULL THEN
        RAISE EXCEPTION 'payment %: turn % has no turn before it', NEW."moneyInId", NEW."turn"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."kind" = 'reversed' AND last_kind = 'refund' THEN
        RAISE EXCEPTION 'payment %: a refund is not turned round', NEW."moneyInId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."cents" > paid THEN
        RAISE EXCEPTION 'payment %: more goes back than was paid', NEW."moneyInId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "MoneyBack_turns" BEFORE INSERT ON "MoneyBack"
    FOR EACH ROW EXECUTE FUNCTION "MoneyBack_turns"();

CREATE TRIGGER "MoneyIn_append_only" BEFORE UPDATE OR DELETE ON "MoneyIn"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyIn');

CREATE TRIGGER "MoneyIn_append_only_truncate" BEFORE TRUNCATE ON "MoneyIn"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyIn');

CREATE TRIGGER "MoneyBack_append_only" BEFORE UPDATE OR DELETE ON "MoneyBack"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyBack');

CREATE TRIGGER "MoneyBack_append_only_truncate" BEFORE TRUNCATE ON "MoneyBack"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyBack');

CREATE TRIGGER "StudioLine_append_only" BEFORE UPDATE OR DELETE ON "StudioLine"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('StudioLine');

CREATE TRIGGER "StudioLine_append_only_truncate" BEFORE TRUNCATE ON "StudioLine"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('StudioLine');

CREATE TRIGGER "MonthCheck_append_only" BEFORE UPDATE OR DELETE ON "MonthCheck"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MonthCheck');

CREATE TRIGGER "MonthCheck_append_only_truncate" BEFORE TRUNCATE ON "MonthCheck"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MonthCheck');

-- A decided dispute can be decided the other way later, as often as the card companies like.
CREATE TRIGGER "MoneyDispute_forward_only" BEFORE UPDATE OR DELETE ON "MoneyDispute"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('MoneyDispute',
        'open>answered open>won open>lost answered>won answered>lost won>lost lost>won', 'feeCents turn answer answeredAt endedAt');

CREATE TRIGGER "MoneyDispute_forward_only_truncate" BEFORE TRUNCATE ON "MoneyDispute"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyDispute');

COMMIT;
