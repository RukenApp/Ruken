BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "PlayerEvent", "PlayerStat", "GameSignal", "AchievementDraft" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "PlayerEvent") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "PlayerEvent" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "PlayerStat") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "PlayerStat" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "GameSignal") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "GameSignal" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AchievementDraft") THEN
    RAISE EXCEPTION 'slice9 rollback refused: "AchievementDraft" holds rows';
  END IF;
END $$;

DROP TABLE "PlayerEvent";
DROP TABLE "PlayerStat";
DROP TABLE "GameSignal";
DROP TABLE "AchievementDraft";
DROP TYPE "SignalKind";
DROP TYPE "DraftState";

COMMIT;
