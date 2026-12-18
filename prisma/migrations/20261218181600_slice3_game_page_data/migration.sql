-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "about" TEXT,
ADD COLUMN     "controls" TEXT[] DEFAULT ARRAY['gamepad']::TEXT[],
ADD COLUMN     "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "moods" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "playerModes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "releasedAt" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "GamePicture" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "alt" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GamePicture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameUpdate" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "pictureKey" TEXT,
    "publishedAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameAchievement" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "retired" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GameAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerAchievement" (
    "id" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "earnedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GamePicture_key_key" ON "GamePicture"("key");

-- CreateIndex
CREATE UNIQUE INDEX "GamePicture_gameId_position_key" ON "GamePicture"("gameId", "position");

-- CreateIndex
CREATE INDEX "GameUpdate_gameId_publishedAt_idx" ON "GameUpdate"("gameId", "publishedAt");

-- CreateIndex
CREATE INDEX "GameAchievement_gameId_position_idx" ON "GameAchievement"("gameId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "GameAchievement_gameId_code_key" ON "GameAchievement"("gameId", "code");

-- CreateIndex
CREATE INDEX "PlayerAchievement_userId_idx" ON "PlayerAchievement"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerAchievement_achievementId_userId_key" ON "PlayerAchievement"("achievementId", "userId");

-- AddForeignKey
ALTER TABLE "GamePicture" ADD CONSTRAINT "GamePicture_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameUpdate" ADD CONSTRAINT "GameUpdate_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameAchievement" ADD CONSTRAINT "GameAchievement_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_achievementId_fkey" FOREIGN KEY ("achievementId") REFERENCES "GameAchievement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Game"
    ADD CONSTRAINT "Game_about_check" CHECK ("about" IS NULL OR char_length("about") <= 280),
    ADD CONSTRAINT "Game_controls_check" CHECK (
        "controls" IS NOT NULL AND 'gamepad' = ANY("controls")
        AND "controls" <@ ARRAY['gamepad', 'touch', 'keyboard_mouse']::text[]
    );

ALTER TABLE "GamePicture"
    ADD CONSTRAINT "GamePicture_position_check" CHECK ("position" BETWEEN 0 AND 9),
    ADD CONSTRAINT "GamePicture_key_check" CHECK ("key" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$'),
    ADD CONSTRAINT "GamePicture_bytes_check" CHECK ("bytes" > 0),
    ADD CONSTRAINT "GamePicture_width_check" CHECK ("width" > 0),
    ADD CONSTRAINT "GamePicture_height_check" CHECK ("height" > 0);

ALTER TABLE "GameUpdate"
    ADD CONSTRAINT "GameUpdate_title_check" CHECK (char_length("title") BETWEEN 1 AND 120),
    ADD CONSTRAINT "GameUpdate_body_check" CHECK (char_length("body") BETWEEN 1 AND 2000),
    ADD CONSTRAINT "GameUpdate_pictureKey_check" CHECK ("pictureKey" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$');
