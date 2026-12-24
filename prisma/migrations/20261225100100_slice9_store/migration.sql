BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "ExtraKind" AS ENUM ('keep', 'pass');

CREATE TYPE "ExtraCheckoutState" AS ENUM ('open', 'paying', 'paid', 'closed');

CREATE TYPE "ListingKind" AS ENUM ('extra', 'achievement');

CREATE TYPE "ListingDecision" AS ENUM ('accepted', 'sent_back');

CREATE TABLE "GameExtra" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "ExtraKind" NOT NULL,
    "name" TEXT NOT NULL,
    "says" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "pictureKey" TEXT,
    "lastDay" DATE,
    "version" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "offAt" TIMESTAMPTZ,
    "acceptedAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameExtra_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExtraDraft" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "extraId" TEXT,
    "code" TEXT,
    "kind" "ExtraKind" NOT NULL,
    "name" TEXT,
    "says" TEXT,
    "priceCents" INTEGER,
    "pictureKey" TEXT,
    "lastDay" DATE,
    "state" "DraftState" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ExtraDraft_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExtraCheckout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "extraId" TEXT NOT NULL,
    "extraVersion" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "providerSessionId" TEXT,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "state" "ExtraCheckoutState" NOT NULL DEFAULT 'open',
    "openedAt" TIMESTAMPTZ NOT NULL,
    "paidAt" TIMESTAMPTZ,

    CONSTRAINT "ExtraCheckout_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExtraPurchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "extraId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "makerUserId" TEXT NOT NULL,
    "checkoutId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerPaymentId" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "boughtAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ExtraPurchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ListingCheck" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "kind" "ListingKind" NOT NULL,
    "listingId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "decision" "ListingDecision" NOT NULL,
    "reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "note" TEXT,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ListingCheck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GameStoreOff" (
    "gameId" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameStoreOff_pkey" PRIMARY KEY ("gameId")
);

CREATE INDEX "GameExtra_gameId_position_idx" ON "GameExtra"("gameId", "position");

CREATE UNIQUE INDEX "GameExtra_gameId_code_key" ON "GameExtra"("gameId", "code");

-- This one and the one on ExtraCheckout's four columns are for a sale's foreign keys to point at.
CREATE UNIQUE INDEX "GameExtra_id_gameId_key" ON "GameExtra"("id", "gameId");

CREATE UNIQUE INDEX "ExtraDraft_extraId_key" ON "ExtraDraft"("extraId");

CREATE UNIQUE INDEX "ExtraDraft_gameId_code_key" ON "ExtraDraft"("gameId", "code");

CREATE UNIQUE INDEX "ExtraCheckout_providerSessionId_key" ON "ExtraCheckout"("providerSessionId");

CREATE INDEX "ExtraCheckout_userId_idx" ON "ExtraCheckout"("userId");

CREATE UNIQUE INDEX "ExtraCheckout_id_userId_extraId_priceCents_key" ON "ExtraCheckout"("id", "userId", "extraId", "priceCents");

-- A person has one started purchase of an extra at a time.
CREATE UNIQUE INDEX "ExtraCheckout_started_key" ON "ExtraCheckout"("userId", "extraId") WHERE "state" IN ('open', 'paying');

CREATE UNIQUE INDEX "ExtraPurchase_checkoutId_key" ON "ExtraPurchase"("checkoutId");

CREATE UNIQUE INDEX "ExtraPurchase_providerPaymentId_key" ON "ExtraPurchase"("providerPaymentId");

CREATE INDEX "ExtraPurchase_gameId_boughtAt_idx" ON "ExtraPurchase"("gameId", "boughtAt");

CREATE UNIQUE INDEX "ExtraPurchase_userId_extraId_key" ON "ExtraPurchase"("userId", "extraId");

CREATE INDEX "ListingCheck_gameId_at_idx" ON "ListingCheck"("gameId", "at");

CREATE UNIQUE INDEX "ListingCheck_listingId_version_key" ON "ListingCheck"("listingId", "version");

ALTER TABLE "GameExtra" ADD CONSTRAINT "GameExtra_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_extraId_fkey" FOREIGN KEY ("extraId") REFERENCES "GameExtra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_extraId_fkey" FOREIGN KEY ("extraId") REFERENCES "GameExtra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_makerUserId_fkey" FOREIGN KEY ("makerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A sale can't say another game than its extra's, or another buyer, extra or price than its checkout's.
ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_extraId_gameId_fkey" FOREIGN KEY ("extraId", "gameId") REFERENCES "GameExtra"("id", "gameId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_checkoutId_userId_extraId_priceCents_fkey" FOREIGN KEY ("checkoutId", "userId", "extraId", "priceCents") REFERENCES "ExtraCheckout"("id", "userId", "extraId", "priceCents") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ListingCheck" ADD CONSTRAINT "ListingCheck_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GameStoreOff" ADD CONSTRAINT "GameStoreOff_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GameExtra" ADD CONSTRAINT "GameExtra_code_check"
    CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40);

ALTER TABLE "GameExtra" ADD CONSTRAINT "GameExtra_words_check"
    CHECK (char_length("name") BETWEEN 1 AND 40 AND char_length("says") BETWEEN 1 AND 300);

ALTER TABLE "GameExtra" ADD CONSTRAINT "GameExtra_priceCents_check"
    CHECK ("priceCents" IN (99, 199, 299, 399, 499, 699, 999, 1499, 1999, 2499, 2999, 3999));

ALTER TABLE "GameExtra" ADD CONSTRAINT "GameExtra_lastDay_check"
    CHECK (("kind" = 'pass') = ("lastDay" IS NOT NULL));

ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_code_check"
    CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40);

ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_words_check"
    CHECK (char_length("name") BETWEEN 1 AND 40 AND char_length("says") BETWEEN 1 AND 300);

ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_priceCents_check"
    CHECK ("priceCents" IN (99, 199, 299, 399, 499, 699, 999, 1499, 1999, 2499, 2999, 3999));

-- An unfinished one can miss any answer. One that was sent is whole.
ALTER TABLE "ExtraDraft" ADD CONSTRAINT "ExtraDraft_sent_check"
    CHECK ("state" = 'draft' OR (num_nulls("code", "name", "says", "priceCents", "sentAt") = 0 AND ("kind" = 'pass') = ("lastDay" IS NOT NULL)));

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_provider_check"
    CHECK ("provider" IN ('coinflow', 'fake'));

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_numbers_check"
    CHECK ("priceCents" > 0 AND "attempt" > 0);

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_session_check"
    CHECK ("state" IN ('open', 'closed') OR "providerSessionId" IS NOT NULL);

ALTER TABLE "ExtraCheckout" ADD CONSTRAINT "ExtraCheckout_paidAt_check"
    CHECK (("state" = 'paid') = ("paidAt" IS NOT NULL));

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_provider_check"
    CHECK ("provider" IN ('coinflow', 'fake'));

ALTER TABLE "ExtraPurchase" ADD CONSTRAINT "ExtraPurchase_priceCents_check"
    CHECK ("priceCents" > 0);

ALTER TABLE "ListingCheck" ADD CONSTRAINT "ListingCheck_note_check"
    CHECK (char_length("note") <= 500);

-- Owning is the purchase row, so it can't be changed or taken away. A check is kept the same way.
CREATE TRIGGER "ExtraPurchase_append_only" BEFORE UPDATE OR DELETE ON "ExtraPurchase"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('ExtraPurchase');

CREATE TRIGGER "ExtraPurchase_append_only_truncate" BEFORE TRUNCATE ON "ExtraPurchase"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('ExtraPurchase');

CREATE TRIGGER "ListingCheck_append_only" BEFORE UPDATE OR DELETE ON "ListingCheck"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('ListingCheck');

CREATE TRIGGER "ListingCheck_append_only_truncate" BEFORE TRUNCATE ON "ListingCheck"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('ListingCheck');

COMMIT;
