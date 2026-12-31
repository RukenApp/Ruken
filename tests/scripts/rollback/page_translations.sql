-- Put the Worker before pages were translated for readers live again first, and run this after. What our AI wrote is deleted with it, and it
-- can be written again.
BEGIN;

SET LOCAL lock_timeout = '5s';

DROP TRIGGER "Game_old_translations" ON "Game";
DROP TRIGGER "GameUpdate_old_translations" ON "GameUpdate";
DROP TRIGGER "GameAchievement_old_translations" ON "GameAchievement";
DROP FUNCTION drop_old_translations();
DROP TABLE "PageTranslation";

COMMIT;
