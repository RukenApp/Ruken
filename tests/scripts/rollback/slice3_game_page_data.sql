BEGIN;
DROP TABLE "PlayerAchievement", "GameAchievement", "GameUpdate", "GamePicture";
ALTER TABLE "Game"
    DROP COLUMN "about", DROP COLUMN "controls", DROP COLUMN "genres",
    DROP COLUMN "languages", DROP COLUMN "moods", DROP COLUMN "playerModes",
    DROP COLUMN "releasedAt";
COMMIT;
