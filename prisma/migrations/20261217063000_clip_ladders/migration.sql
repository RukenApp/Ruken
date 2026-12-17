-- AlterTable
ALTER TABLE "GameClip" ADD COLUMN     "durationMs" INTEGER,
ADD COLUMN     "encodedAt" TIMESTAMPTZ,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "ladder" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "width" INTEGER,

ADD CONSTRAINT "GameClip_position_check" CHECK ("position" >= 0 AND "position" <= 4),
ADD CONSTRAINT "GameClip_ladder_check" CHECK (
  "ladder" <@ ARRAY[240, 360, 480, 720, 1080]
  AND (cardinality("ladder") = 0) = ("encodedAt" IS NULL)
);
