-- What our AI made of a game's page for people who read another language. It is kept only as long as the English it is of: a trigger on each
-- table that English is in takes it away in the same moment, so no way of changing or deleting it can leave a translation behind.
BEGIN;

SET LOCAL lock_timeout = '5s';

-- The previews' shared database ran this under an older name, so there it starts again. Nothing else has either of them.
DROP TABLE IF EXISTS "PageTranslation";
DROP FUNCTION IF EXISTS drop_old_translations() CASCADE;

CREATE TABLE "PageTranslation" (
    "gameId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PageTranslation_pkey" PRIMARY KEY ("gameId", "code", "from"),
    CONSTRAINT "PageTranslation_words_check" CHECK (char_length("from") BETWEEN 1 AND 600 AND char_length("to") BETWEEN 1 AND 900)
);

ALTER TABLE "PageTranslation" ADD CONSTRAINT "PageTranslation_gameId_fkey"
    FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Its arguments are the column that names the game, and then each column that holds words.
CREATE FUNCTION drop_old_translations() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = pg_catalog, public
AS $$
DECLARE
    was jsonb := to_jsonb(OLD);
    is_now jsonb := CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(NEW) ELSE '{}' END;
    gone text[] := '{}';
BEGIN
    FOR i IN 1 .. TG_NARGS - 1 LOOP
        IF was ->> TG_ARGV[i] IS DISTINCT FROM is_now ->> TG_ARGV[i] THEN
            gone := gone || (was ->> TG_ARGV[i]);
        END IF;
    END LOOP;
    DELETE FROM "PageTranslation" WHERE "gameId" = was ->> TG_ARGV[0] AND "from" = ANY (gone);
    RETURN NULL;
END;
$$;

CREATE TRIGGER "Game_old_translations" AFTER UPDATE OF "about", "oneLine" ON "Game"
    FOR EACH ROW EXECUTE FUNCTION drop_old_translations('id', 'about', 'oneLine');
CREATE TRIGGER "GameUpdate_old_translations" AFTER UPDATE OF "title", "body" OR DELETE ON "GameUpdate"
    FOR EACH ROW EXECUTE FUNCTION drop_old_translations('gameId', 'title', 'body');
CREATE TRIGGER "GameAchievement_old_translations" AFTER UPDATE OF "title", "description" OR DELETE ON "GameAchievement"
    FOR EACH ROW EXECUTE FUNCTION drop_old_translations('gameId', 'title', 'description');

COMMIT;
