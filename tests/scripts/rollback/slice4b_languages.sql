-- Put the Worker before a game's own languages live again first, and run this after. Every language a maker added goes, those players read too:
-- the game's page shows its English words again, as it does in that Worker. The kind "language" stays, because Postgres can't take a value
-- out, and so do the answers staff gave about one, because no answer is ever deleted. Don't wait between the two: until this has run, that
-- Worker takes an ask to an Owner about a language for one about the game's page.
BEGIN;

SET LOCAL lock_timeout = '5s';

LOCK TABLE "OwnerAsk", "LanguageDraft", "GameLanguage" IN ACCESS EXCLUSIVE MODE;

DELETE FROM "OwnerAsk" WHERE "languageId" IS NOT NULL;

DROP INDEX "OwnerAsk_game_key";

ALTER TABLE "OwnerAsk" DROP COLUMN "languageId";

CREATE UNIQUE INDEX "OwnerAsk_game_key" ON "OwnerAsk"("gameId") WHERE "awardId" IS NULL;

DROP TABLE "LanguageDraft";

DROP TABLE "GameLanguage";

COMMIT;
