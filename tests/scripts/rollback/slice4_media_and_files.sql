BEGIN;
LOCK TABLE "GameClip", "GameHeldClip" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT FROM "GameClip" GROUP BY "gameId", "shape" HAVING count(*) > 1)
        OR EXISTS (SELECT FROM "GameHeldClip" GROUP BY "gameId", "shape" HAVING count(*) > 1)
    THEN
        RAISE EXCEPTION 'Multiple clips of one shape require point-in-time restore';
    END IF;
END $$;

DROP TABLE "GamePullScan", "GameFile", "GameHeldPicture";
DROP INDEX "GameClip_gameId_shape_position_key", "GameHeldClip_gameId_shape_position_key";
ALTER TABLE "GameHeldClip"
    DROP COLUMN "position", DROP COLUMN "ladder", DROP COLUMN "width",
    DROP COLUMN "height", DROP COLUMN "durationMs", DROP COLUMN "encodedAt";
CREATE UNIQUE INDEX "GameClip_gameId_shape_key" ON "GameClip"("gameId", "shape");
CREATE UNIQUE INDEX "GameHeldClip_gameId_shape_key" ON "GameHeldClip"("gameId", "shape");
COMMIT;
