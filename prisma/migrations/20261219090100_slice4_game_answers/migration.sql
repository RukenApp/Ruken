ALTER TABLE "Game"
    ADD COLUMN "serverAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "goodToKnow" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "playsOffline" BOOLEAN,
    ADD COLUMN "madeWith" TEXT,
    ADD COLUMN "contentAnswers" JSONB,
    ADD COLUMN "contentNote" TEXT,
    ADD COLUMN "heldAnswers" JSONB,
    ADD COLUMN "look" JSONB,
    ADD COLUMN "bannerKey" TEXT,
    ADD COLUMN "heldBannerKey" TEXT,
    ADD CONSTRAINT "Game_serverAreas_check" CHECK (
        "serverAreas" <@ ARRAY['eastern_us_canada', 'western_us_canada', 'mexico_central_america',
            'south_america', 'western_europe', 'eastern_europe', 'middle_east', 'africa', 'india_south_asia',
            'east_asia', 'southeast_asia', 'australia_new_zealand', 'anywhere']::TEXT[]
        AND array_position("serverAreas", NULL) IS NULL
        AND (NOT ('anywhere' = ANY("serverAreas")) OR cardinality("serverAreas") = 1)
    ),
    ADD CONSTRAINT "Game_goodToKnow_check" CHECK (
        "goodToKnow" <@ ARRAY['one_hand', 'needs_sound', 'subtitles', 'flashing_lights']::TEXT[]
        AND array_position("goodToKnow", NULL) IS NULL
    ),
    ADD CONSTRAINT "Game_madeWith_check" CHECK (
        "madeWith" IS NULL OR "madeWith" IN ('custom_web', 'godot', 'unity', 'unreal', 'gamemaker', 'bevy', 'other')
    ),
    ADD CONSTRAINT "Game_contentNote_check" CHECK ("contentNote" IS NULL OR char_length("contentNote") <= 100),
    ADD CONSTRAINT "Game_json_check" CHECK (
        ("contentAnswers" IS NULL OR jsonb_typeof("contentAnswers") = 'object')
        AND ("heldAnswers" IS NULL OR jsonb_typeof("heldAnswers") = 'object')
        AND ("look" IS NULL OR jsonb_typeof("look") = 'object')
    ),
    ADD CONSTRAINT "Game_banner_check" CHECK (
        ("bannerKey" IS NULL OR "bannerKey" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$')
        AND ("heldBannerKey" IS NULL OR "heldBannerKey" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$')
    ),
    ADD CONSTRAINT "Game_heldAnswers_check" CHECK (
        "state" = 'live' OR ("heldAnswers" IS NULL AND "heldBannerKey" IS NULL)
    );

CREATE UNIQUE INDEX "Game_bannerKey_key" ON "Game"("bannerKey");
CREATE UNIQUE INDEX "Game_heldBannerKey_key" ON "Game"("heldBannerKey");

ALTER TABLE "GameUpdate"
    ADD COLUMN "waiting" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "heldTitle" TEXT,
    ADD COLUMN "heldBody" TEXT,
    ADD COLUMN "heldPictureKey" TEXT,
    ADD CONSTRAINT "GameUpdate_heldTitle_check" CHECK ("heldTitle" IS NULL OR char_length("heldTitle") BETWEEN 1 AND 120),
    ADD CONSTRAINT "GameUpdate_heldBody_check" CHECK ("heldBody" IS NULL OR char_length("heldBody") BETWEEN 1 AND 2000),
    ADD CONSTRAINT "GameUpdate_heldPictureKey_check" CHECK (
        "heldPictureKey" IS NULL OR "heldPictureKey" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$'
    );
