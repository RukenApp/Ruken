BEGIN;
ALTER TABLE "GameUpdate"
    DROP COLUMN "waiting", DROP COLUMN "heldTitle", DROP COLUMN "heldBody", DROP COLUMN "heldPictureKey";
ALTER TABLE "Game"
    DROP COLUMN "serverAreas", DROP COLUMN "goodToKnow", DROP COLUMN "playsOffline",
    DROP COLUMN "madeWith", DROP COLUMN "contentAnswers", DROP COLUMN "contentNote",
    DROP COLUMN "heldAnswers", DROP COLUMN "look", DROP COLUMN "bannerKey", DROP COLUMN "heldBannerKey";
COMMIT;
