DROP INDEX "GameClip_gameId_shape_key";
CREATE UNIQUE INDEX "GameClip_gameId_shape_position_key" ON "GameClip"("gameId", "shape", "position");

ALTER TABLE "GameHeldClip"
    ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "ladder" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    ADD COLUMN "width" INTEGER,
    ADD COLUMN "height" INTEGER,
    ADD COLUMN "durationMs" INTEGER,
    ADD COLUMN "encodedAt" TIMESTAMPTZ,
    ADD CONSTRAINT "GameHeldClip_position_check" CHECK ("position" BETWEEN 0 AND 4),
    ADD CONSTRAINT "GameHeldClip_ladder_check" CHECK (
        "ladder" <@ ARRAY[240, 360, 480, 720, 1080]
        AND array_position("ladder", NULL) IS NULL
        AND (cardinality("ladder") = 0) = ("encodedAt" IS NULL)
    );

DROP INDEX "GameHeldClip_gameId_shape_key";
CREATE UNIQUE INDEX "GameHeldClip_gameId_shape_position_key" ON "GameHeldClip"("gameId", "shape", "position");

CREATE TABLE "GameHeldPicture" (
    "id" TEXT PRIMARY KEY,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "position" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "alt" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "GameHeldPicture_position_check" CHECK ("position" BETWEEN 0 AND 9),
    CONSTRAINT "GameHeldPicture_key_check" CHECK ("key" ~ '^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$'),
    CONSTRAINT "GameHeldPicture_bytes_check" CHECK ("bytes" > 0),
    CONSTRAINT "GameHeldPicture_width_check" CHECK ("width" > 0),
    CONSTRAINT "GameHeldPicture_height_check" CHECK ("height" > 0)
);
CREATE UNIQUE INDEX "GameHeldPicture_key_key" ON "GameHeldPicture"("key");
CREATE UNIQUE INDEX "GameHeldPicture_gameId_position_key" ON "GameHeldPicture"("gameId", "position");

CREATE TABLE "GameFile" (
    "id" TEXT PRIMARY KEY,
    "pullId" TEXT NOT NULL REFERENCES "GamePull"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "path" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "contentType" TEXT NOT NULL,
    CONSTRAINT "GameFile_path_check" CHECK (char_length("path") BETWEEN 1 AND 300 AND left("path", 1) <> '/'),
    CONSTRAINT "GameFile_bytes_check" CHECK ("bytes" >= 0)
);
CREATE UNIQUE INDEX "GameFile_pullId_path_key" ON "GameFile"("pullId", "path");

CREATE TABLE "GamePullScan" (
    "pullId" TEXT PRIMARY KEY REFERENCES "GamePull"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "outsideHosts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "unlistedHosts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "flags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "saidOffline" BOOLEAN,
    "scannedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "GamePullScan_flags_check" CHECK (
        "flags" <@ ARRAY['unlisted_host', 'offline_mismatch', 'service_worker', 'scan_incomplete']::TEXT[]
        AND array_position("flags", NULL) IS NULL
    )
);
