BEGIN;
LOCK TABLE "PremiumMembership", "CheckoutIntent", "MembershipStart"
    IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF (EXISTS (SELECT 1 FROM "PremiumMembership" WHERE provider = 'beta')
    OR EXISTS (SELECT 1 FROM "CheckoutIntent" WHERE provider = 'beta')
    OR EXISTS (SELECT 1 FROM "MembershipStart" WHERE provider = 'beta')) THEN
        RAISE EXCEPTION 'Beta membership rows require point-in-time restore';
    END IF;
END $$;
ALTER TABLE "PremiumMembership"
    DROP CONSTRAINT "PremiumMembership_provider_check",
    ADD CONSTRAINT "PremiumMembership_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake'));
ALTER TABLE "CheckoutIntent"
    DROP CONSTRAINT "CheckoutIntent_provider_check",
    ADD CONSTRAINT "CheckoutIntent_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake'));
ALTER TABLE "MembershipStart"
    DROP CONSTRAINT "MembershipStart_provider_check",
    ADD CONSTRAINT "MembershipStart_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake'));
COMMIT;
