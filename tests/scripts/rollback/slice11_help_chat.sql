-- Put the Worker before the help chat live again first, and run this after. From this migration on, the Worker clears a person's chats
-- as their account goes, so without these tables nobody could have their account removed.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- Held until COMMIT, so no row can arrive between the check and the drop.
LOCK TABLE "RukenChat", "RukenChatMessage", "RukenChatReport", "AiHold" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM "RukenChat") OR EXISTS (SELECT FROM "AiHold" WHERE "lane" = 'help') THEN
    RAISE EXCEPTION 'slice11 rollback refused: "RukenChat" holds rows, or money is set aside for a help chat';
  END IF;
END $$;

ALTER TABLE "AiHold" DROP CONSTRAINT "AiHold_lane_check";

ALTER TABLE "AiHold" ADD CONSTRAINT "AiHold_lane_check"
    CHECK ("lane" IN ('words', 'pictures', 'staff'));

DROP TABLE "RukenChatReport";

DROP TABLE "RukenChatMessage";

DROP TABLE "RukenChat";

DROP TYPE "RukenChatWhy";

DROP TYPE "RukenChatWriter";

DROP TYPE "RukenChatState";

COMMIT;
