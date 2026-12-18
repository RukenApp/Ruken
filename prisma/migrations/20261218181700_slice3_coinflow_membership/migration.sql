-- AlterTable
ALTER TABLE "BillingCustomer" ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'stripe',
ADD COLUMN     "providerCustomerId" TEXT,
ALTER COLUMN "stripeCustomerId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PremiumMembership" ADD COLUMN     "isBetaFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'stripe',
ADD COLUMN     "providerSubscriptionId" TEXT,
ALTER COLUMN "stripeSubscriptionId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "CheckoutIntent" ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'stripe',
ADD COLUMN     "providerSessionId" TEXT,
ALTER COLUMN "stripeCheckoutSessionId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "WebhookInbox" ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'stripe';

-- AlterTable
ALTER TABLE "MembershipStart" ADD COLUMN     "provider" TEXT NOT NULL DEFAULT 'stripe',
ADD COLUMN     "providerSubscriptionId" TEXT,
ALTER COLUMN "stripeSubscriptionId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "BillingCustomer_providerCustomerId_key" ON "BillingCustomer"("providerCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "PremiumMembership_providerSubscriptionId_key" ON "PremiumMembership"("providerSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckoutIntent_providerSessionId_key" ON "CheckoutIntent"("providerSessionId");

ALTER TABLE "BillingCustomer"
    ADD CONSTRAINT "BillingCustomer_provider_check" CHECK ("provider" IN ('stripe', 'coinflow', 'fake')),
    ADD CONSTRAINT "BillingCustomer_id_check" CHECK ("stripeCustomerId" IS NOT NULL OR "providerCustomerId" IS NOT NULL);

ALTER TABLE "PremiumMembership"
    ADD CONSTRAINT "PremiumMembership_provider_check" CHECK ("provider" IN ('stripe', 'coinflow', 'fake')),
    ADD CONSTRAINT "PremiumMembership_id_check" CHECK ("stripeSubscriptionId" IS NOT NULL OR "providerSubscriptionId" IS NOT NULL);

ALTER TABLE "CheckoutIntent"
    ADD CONSTRAINT "CheckoutIntent_provider_check" CHECK ("provider" IN ('stripe', 'coinflow', 'fake')),
    ADD CONSTRAINT "CheckoutIntent_id_check" CHECK ("stripeCheckoutSessionId" IS NOT NULL OR "providerSessionId" IS NOT NULL);

ALTER TABLE "WebhookInbox"
    ADD CONSTRAINT "WebhookInbox_provider_check" CHECK ("provider" IN ('stripe', 'coinflow', 'fake'));

ALTER TABLE "MembershipStart"
    ADD CONSTRAINT "MembershipStart_provider_check" CHECK ("provider" IN ('stripe', 'coinflow', 'fake')),
    ADD CONSTRAINT "MembershipStart_id_check" CHECK ("stripeSubscriptionId" IS NOT NULL OR "providerSubscriptionId" IS NOT NULL);
