BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "MembershipCharge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerPaymentId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "periodStart" TIMESTAMPTZ NOT NULL,
    "periodEnd" TIMESTAMPTZ NOT NULL,
    "paidAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MembershipCharge_pkey" PRIMARY KEY ("id")
);

-- A refund that was started. The row is saved before the provider is asked, and goes once the answer is kept.
CREATE TABLE "MembershipRefundIntent" (
    "id" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "line" JSONB NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MembershipRefundIntent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MembershipRefund" (
    "id" TEXT NOT NULL,
    "chargeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "MembershipRefund_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MembershipCharge_providerPaymentId_key" ON "MembershipCharge"("providerPaymentId");

-- For a refund's foreign key to point at.
CREATE UNIQUE INDEX "MembershipCharge_id_userId_cents_key" ON "MembershipCharge"("id", "userId", "cents");

CREATE INDEX "MembershipCharge_userId_paidAt_idx" ON "MembershipCharge"("userId", "paidAt");

CREATE UNIQUE INDEX "MembershipRefundIntent_chargeId_key" ON "MembershipRefundIntent"("chargeId");

CREATE UNIQUE INDEX "MembershipRefund_chargeId_key" ON "MembershipRefund"("chargeId");

CREATE INDEX "MembershipRefund_userId_at_idx" ON "MembershipRefund"("userId", "at");

ALTER TABLE "MembershipCharge" ADD CONSTRAINT "MembershipCharge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MembershipRefundIntent" ADD CONSTRAINT "MembershipRefundIntent_chargeId_fkey" FOREIGN KEY ("chargeId") REFERENCES "MembershipCharge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A refund gives back the whole of one payment, to the person who paid it.
ALTER TABLE "MembershipRefund" ADD CONSTRAINT "MembershipRefund_chargeId_userId_cents_fkey" FOREIGN KEY ("chargeId", "userId", "cents") REFERENCES "MembershipCharge"("id", "userId", "cents") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MembershipRefund" ADD CONSTRAINT "MembershipRefund_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MembershipCharge" ADD CONSTRAINT "MembershipCharge_provider_check"
    CHECK ("provider" IN ('coinflow', 'fake'));

ALTER TABLE "MembershipCharge" ADD CONSTRAINT "MembershipCharge_cents_check"
    CHECK ("cents" > 0);

ALTER TABLE "MembershipCharge" ADD CONSTRAINT "MembershipCharge_period_check"
    CHECK ("periodEnd" > "periodStart");

ALTER TABLE "MembershipRefund" ADD CONSTRAINT "MembershipRefund_cents_check"
    CHECK ("cents" > 0);

CREATE TRIGGER "MembershipCharge_append_only" BEFORE UPDATE OR DELETE ON "MembershipCharge"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MembershipCharge');

CREATE TRIGGER "MembershipCharge_append_only_truncate" BEFORE TRUNCATE ON "MembershipCharge"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MembershipCharge');

CREATE TRIGGER "MembershipRefund_append_only" BEFORE UPDATE OR DELETE ON "MembershipRefund"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MembershipRefund');

CREATE TRIGGER "MembershipRefund_append_only_truncate" BEFORE TRUNCATE ON "MembershipRefund"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MembershipRefund');

COMMIT;
