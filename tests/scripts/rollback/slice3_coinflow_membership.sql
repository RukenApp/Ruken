BEGIN;
LOCK TABLE "BillingCustomer", "PremiumMembership", "CheckoutIntent", "WebhookInbox", "MembershipStart"
    IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT FROM "BillingCustomer" WHERE provider <> 'stripe')
    OR EXISTS (SELECT FROM "PremiumMembership" WHERE provider <> 'stripe')
    OR EXISTS (SELECT FROM "CheckoutIntent" WHERE provider <> 'stripe')
    OR EXISTS (SELECT FROM "WebhookInbox" WHERE provider <> 'stripe')
    OR EXISTS (SELECT FROM "MembershipStart" WHERE provider <> 'stripe') THEN
        RAISE EXCEPTION 'Non-Stripe rows require point-in-time restore';
    END IF;
END $$;
ALTER TABLE "BillingCustomer"
    ALTER COLUMN "stripeCustomerId" SET NOT NULL,
    DROP COLUMN "providerCustomerId", DROP COLUMN "provider";
ALTER TABLE "PremiumMembership"
    ALTER COLUMN "stripeSubscriptionId" SET NOT NULL,
    DROP COLUMN "providerSubscriptionId", DROP COLUMN "provider", DROP COLUMN "isBetaFree";
ALTER TABLE "CheckoutIntent"
    ALTER COLUMN "stripeCheckoutSessionId" SET NOT NULL,
    DROP COLUMN "providerSessionId", DROP COLUMN "provider";
ALTER TABLE "WebhookInbox" DROP COLUMN "provider";
ALTER TABLE "MembershipStart"
    ALTER COLUMN "stripeSubscriptionId" SET NOT NULL,
    DROP COLUMN "providerSubscriptionId", DROP COLUMN "provider";
COMMIT;
