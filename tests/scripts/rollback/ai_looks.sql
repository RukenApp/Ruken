-- The Worker goes back first: one that sets money aside can't ask the AI anything without these tables. Then this file, before
-- the `slice8` ones.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drops.
LOCK TABLE "AiLook", "AiFlag", "AiHold" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "AiLook") THEN
    RAISE EXCEPTION 'ai_looks rollback refused: "AiLook" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AiFlag") THEN
    RAISE EXCEPTION 'ai_looks rollback refused: "AiFlag" holds rows';
  END IF;
  IF EXISTS (SELECT FROM "AiHold") THEN
    RAISE EXCEPTION 'ai_looks rollback refused: "AiHold" holds rows';
  END IF;
END $$;

DROP TABLE "AiHold";
DROP TABLE "AiFlag";
DROP TABLE "AiLook";

COMMIT;
