ALTER TABLE "PremiumMembership"
    DROP CONSTRAINT "PremiumMembership_provider_check",
    ADD CONSTRAINT "PremiumMembership_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake', 'beta')) NOT VALID;
ALTER TABLE "PremiumMembership" VALIDATE CONSTRAINT "PremiumMembership_provider_check";

ALTER TABLE "CheckoutIntent"
    DROP CONSTRAINT "CheckoutIntent_provider_check",
    ADD CONSTRAINT "CheckoutIntent_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake', 'beta')) NOT VALID;
ALTER TABLE "CheckoutIntent" VALIDATE CONSTRAINT "CheckoutIntent_provider_check";

ALTER TABLE "MembershipStart"
    DROP CONSTRAINT "MembershipStart_provider_check",
    ADD CONSTRAINT "MembershipStart_provider_check"
        CHECK ("provider" IN ('stripe', 'coinflow', 'fake', 'beta')) NOT VALID;
ALTER TABLE "MembershipStart" VALIDATE CONSTRAINT "MembershipStart_provider_check";
