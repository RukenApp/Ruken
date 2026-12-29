-- The languages a maker adds for their own game: what players read, what the maker is still working on, and an Owner's yes to one. It adds two
-- tables, a column that is null for every row there is, and a third kind of thing that a person at Ruken checks. The older Worker reads none
-- of them. Undoing it is a second migration, not a revert: tests/scripts/rollback/slice4b_languages.sql.

BEGIN;

SET LOCAL lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "ListingKind" ADD VALUE 'language';

-- AlterTable
ALTER TABLE "OwnerAsk" ADD COLUMN "languageId" TEXT;

-- CreateTable
CREATE TABLE "GameLanguage" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "words" JSONB NOT NULL,
    "acceptedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameLanguage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LanguageDraft" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "languageId" TEXT,
    "code" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "askedAiAt" TIMESTAMPTZ,
    "aiFailed" BOOLEAN NOT NULL DEFAULT false,
    "state" "DraftState" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LanguageDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameLanguage_gameId_code_key" ON "GameLanguage"("gameId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "LanguageDraft_languageId_key" ON "LanguageDraft"("languageId");

-- CreateIndex
CREATE UNIQUE INDEX "LanguageDraft_gameId_code_key" ON "LanguageDraft"("gameId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "OwnerAsk_languageId_key" ON "OwnerAsk"("languageId");

-- AddForeignKey
ALTER TABLE "GameLanguage" ADD CONSTRAINT "GameLanguage_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LanguageDraft" ADD CONSTRAINT "LanguageDraft_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LanguageDraft" ADD CONSTRAINT "LanguageDraft_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "GameLanguage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OwnerAsk" ADD CONSTRAINT "OwnerAsk_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "LanguageDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- One ask for the game itself. A language has its own, as an achievement has.
DROP INDEX "OwnerAsk_game_key";
CREATE UNIQUE INDEX "OwnerAsk_game_key" ON "OwnerAsk"("gameId") WHERE "awardId" IS NULL AND "languageId" IS NULL;

-- The maker's own words are the English ones, so no game has English a second time.
ALTER TABLE "GameLanguage" ADD CONSTRAINT "GameLanguage_code_check" CHECK ("code" ~ '^[a-z]{2}(-[A-Z][A-Za-z]{1,3})?$' AND "code" <> 'en');
ALTER TABLE "LanguageDraft" ADD CONSTRAINT "LanguageDraft_code_check" CHECK ("code" ~ '^[a-z]{2}(-[A-Z][A-Za-z]{1,3})?$' AND "code" <> 'en');
ALTER TABLE "LanguageDraft" ADD CONSTRAINT "LanguageDraft_sent_check" CHECK ("state" = 'draft' OR ("sentAt" IS NOT NULL AND "version" > 0));

COMMIT;
