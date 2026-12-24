-- A creator's channels on Twitch and Kick, the trips out to link one, and what a stream has that a clip doesn't. It only creates, and nothing
-- reads it yet. One trigger is on an older table: a post that is a stream is checked against its rows here. Which place a channel is on is text with a check on its shape, so another place needs no change here.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "CreatorChannel" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "placeUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "linkedAt" TIMESTAMPTZ NOT NULL,
    "askedAt" TIMESTAMPTZ,
    "goneAt" TIMESTAMPTZ,
    "answer" TEXT,
    "unlinkedAt" TIMESTAMPTZ,

    CONSTRAINT "CreatorChannel_pkey" PRIMARY KEY ("id")
);

-- The session is a plain id: signing out deletes the session, and the trip then finds none to come back to.
CREATE TABLE "ChannelAsk" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "stateHash" TEXT NOT NULL,
    "verifier" TEXT NOT NULL,
    "until" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ChannelAsk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LiveStream" (
    "postId" TEXT NOT NULL,
    "channelId" TEXT,
    "place" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ,
    "seenAt" TIMESTAMPTZ NOT NULL,
    "title" TEXT,
    "watching" INTEGER,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "LiveStream_pkey" PRIMARY KEY ("postId")
);

CREATE TABLE "StreamsStopped" (
    "postId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,
    "userId" TEXT NOT NULL,
    "endedAt" TIMESTAMPTZ,
    "endedById" TEXT,

    CONSTRAINT "StreamsStopped_pkey" PRIMARY KEY ("postId", "at")
);

-- One channel, one member, also while one that was unlinked is kept.
CREATE UNIQUE INDEX "CreatorChannel_place_placeUserId_key" ON "CreatorChannel"("place", "placeUserId");

-- One of each place for each member. One that is kept out of sight doesn't count.
CREATE UNIQUE INDEX "CreatorChannel_linked_key" ON "CreatorChannel"("userId", "place") WHERE "unlinkedAt" IS NULL;

-- Those whose time to go comes: a while after they were unlinked, or after the place first had no such channel.
CREATE INDEX "CreatorChannel_unlinked_idx" ON "CreatorChannel"("unlinkedAt") WHERE "unlinkedAt" IS NOT NULL;

CREATE INDEX "CreatorChannel_gone_idx" ON "CreatorChannel"("goneAt") WHERE "goneAt" IS NOT NULL;

CREATE UNIQUE INDEX "ChannelAsk_stateHash_key" ON "ChannelAsk"("stateHash");

CREATE INDEX "ChannelAsk_until_idx" ON "ChannelAsk"("until");

CREATE INDEX "LiveStream_channelId_idx" ON "LiveStream"("channelId");

-- One open stream for each channel, whatever its tabs do.
CREATE UNIQUE INDEX "LiveStream_open_key" ON "LiveStream"("channelId") WHERE "endedAt" IS NULL;

-- Those that weren't seen for a while.
CREATE INDEX "LiveStream_seen_idx" ON "LiveStream"("seenAt") WHERE "endedAt" IS NULL;

-- What the place said about a stream that is over, which has to go within the day.
CREATE INDEX "LiveStream_said_idx" ON "LiveStream"("endedAt") WHERE "endedAt" IS NOT NULL AND ("title" IS NOT NULL OR "watching" IS NOT NULL);

-- One stop for each stream that was wrong. With one for each person, letting them on for one would let them on for another nobody has looked at.
CREATE UNIQUE INDEX "StreamsStopped_open_key" ON "StreamsStopped"("postId") WHERE "endedAt" IS NULL;

-- Whether a creator is stopped.
CREATE INDEX "StreamsStopped_userId_idx" ON "StreamsStopped"("userId") WHERE "endedAt" IS NULL;

-- `User` before `CreatorPost`, as deleting an account writes to them.
ALTER TABLE "CreatorChannel" ADD CONSTRAINT "CreatorChannel_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StreamsStopped" ADD CONSTRAINT "StreamsStopped_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "StreamsStopped" ADD CONSTRAINT "StreamsStopped_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "CreatorChannel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorChannel" ADD CONSTRAINT "CreatorChannel_place_check"
    CHECK ("place" ~ '^[a-z][a-z_]{1,31}$');

ALTER TABLE "CreatorChannel" ADD CONSTRAINT "CreatorChannel_names_check"
    CHECK (char_length("placeUserId") BETWEEN 1 AND 100 AND char_length("name") BETWEEN 1 AND 100);

-- What the place last said, as a short word.
ALTER TABLE "CreatorChannel" ADD CONSTRAINT "CreatorChannel_answer_check"
    CHECK ("answer" ~ '^[a-z][a-z_]{1,31}$');

-- Of one that is unlinked only the place, the id there, the name and the times stay.
ALTER TABLE "CreatorChannel" ADD CONSTRAINT "CreatorChannel_unlinked_check"
    CHECK ("unlinkedAt" IS NULL OR ("askedAt" IS NULL AND "goneAt" IS NULL AND "answer" IS NULL));

ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_place_check"
    CHECK ("place" ~ '^[a-z][a-z_]{1,31}$');

-- The state itself is only in the address. The proof is what PKCE allows.
ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_proof_check"
    CHECK ("stateHash" ~ '^[0-9a-f]{64}$' AND "verifier" ~ '^[A-Za-z0-9._~-]{43,128}$');

ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_said_check"
    CHECK (char_length("title") BETWEEN 1 AND 300 AND "watching" >= 0);

-- The time it began there leads to it as well as the channel does, so the two go together.
ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_channel_check"
    CHECK (("channelId" IS NULL) = ("startedAt" IS NULL));

-- Somebody let them on again, and the row says who.
ALTER TABLE "StreamsStopped" ADD CONSTRAINT "StreamsStopped_ended_check"
    CHECK (("endedAt" IS NULL) = ("endedById" IS NULL));

-- A trip out never changes. The way back deletes it, so it is good once.
CREATE TRIGGER "ChannelAsk_append_only" BEFORE UPDATE ON "ChannelAsk"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('ChannelAsk');

-- Whose channel it is and which one never change. Its name does, and when we asked, and what the place said. How long the place has had no
-- such channel counts from the first time it said so. Unlinking keeps the row, with no stream of it left open, and nothing in it changes until
-- the same person says yes again. Only one that is unlinked can be deleted, so nobody can stream, unlink and be gone.
CREATE FUNCTION "CreatorChannel_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD."unlinkedAt" IS NULL THEN
            RAISE EXCEPTION 'channel %: it is unlinked first, and kept for a while', OLD."id"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        RETURN OLD;
    END IF;
    may := CASE
        WHEN OLD."unlinkedAt" IS NULL AND NEW."unlinkedAt" IS NULL THEN ARRAY['name', 'askedAt', 'goneAt', 'answer']
        WHEN OLD."unlinkedAt" IS NULL THEN ARRAY['unlinkedAt', 'askedAt', 'goneAt', 'answer']
        WHEN NEW."unlinkedAt" IS NULL THEN ARRAY['unlinkedAt', 'linkedAt', 'name']
        ELSE ARRAY[]::text[] END;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'channel %: only these may change now: %', OLD."id", array_to_string(may, ', ')
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."goneAt" <> OLD."goneAt" THEN
        RAISE EXCEPTION 'channel %: it is gone since the first time the place said so', OLD."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF OLD."unlinkedAt" IS NULL AND NEW."unlinkedAt" IS NOT NULL
            AND EXISTS (SELECT FROM "LiveStream" WHERE "channelId" = OLD."id" AND "endedAt" IS NULL) THEN
        RAISE EXCEPTION 'channel %: a stream of it is still open', OLD."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."unlinkedAt" IS NULL AND NEW."linkedAt" < OLD."unlinkedAt" THEN
        RAISE EXCEPTION 'channel %: it is linked again by a new yes', OLD."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorChannel_moves" BEFORE UPDATE OR DELETE ON "CreatorChannel"
    FOR EACH ROW EXECUTE FUNCTION "CreatorChannel_moves"();

-- A stream starts open, for a post that is live, on a linked channel of the one who posted it. It holds the post and then the channel, so a
-- stream that starts and an unlink in the same moment come one after the other.
CREATE FUNCTION "LiveStream_starts"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    channel "CreatorChannel"%ROWTYPE;
    post "CreatorPost"%ROWTYPE;
BEGIN
    SELECT * INTO post FROM "CreatorPost" WHERE "id" = NEW."postId" FOR SHARE;
    SELECT * INTO channel FROM "CreatorChannel" WHERE "id" = NEW."channelId" FOR SHARE;
    IF (post."kind" = 'stream' AND post."state" = 'live' AND NEW."endedAt" IS NULL AND channel."unlinkedAt" IS NULL
            AND channel."userId" = post."creatorUserId" AND channel."place" = NEW."place") IS NOT TRUE THEN
        RAISE EXCEPTION 'stream %: it starts open, for a live post, on a linked channel of its creator', NEW."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "LiveStream_starts" BEFORE INSERT ON "LiveStream"
    FOR EACH ROW EXECUTE FUNCTION "LiveStream_starts"();

-- While a stream is open only what the place says of it changes, and when it was last seen, which never goes back. It ends once, right after
-- its post has left `live`, so whoever ends one has the post's lock first. After that the place's words can only go. Its channel goes, with
-- the time it began there, once that is unlinked and nothing about the stream is open: it isn't locked, no stop is about it, and nobody waits
-- for an answer that it could harm a child. That takes the post's whole lock, which a new report and a new stop wait for. The row itself stays.
CREATE FUNCTION "LiveStream_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[];
    now_is "CreatorPostState";
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'LiveStream rows are never deleted' USING ERRCODE = 'restrict_violation';
    END IF;
    may := CASE
        WHEN OLD."endedAt" IS NOT NULL THEN ARRAY['title', 'watching', 'channelId', 'startedAt']
        WHEN NEW."endedAt" IS NOT NULL THEN ARRAY['endedAt', 'title', 'watching']
        ELSE ARRAY['seenAt', 'title', 'watching'] END;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'stream %: only these may change now: %', OLD."postId", array_to_string(may, ', ')
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."seenAt" < OLD."seenAt" THEN
        RAISE EXCEPTION 'stream %: it was seen later than that', OLD."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."endedAt" IS NOT NULL AND (NEW."title" IS DISTINCT FROM OLD."title" AND NEW."title" IS NOT NULL
            OR NEW."watching" IS DISTINCT FROM OLD."watching" AND NEW."watching" IS NOT NULL
            OR NEW."channelId" IS DISTINCT FROM OLD."channelId" AND NEW."channelId" IS NOT NULL
            OR NEW."startedAt" IS DISTINCT FROM OLD."startedAt" AND NEW."startedAt" IS NOT NULL) THEN
        RAISE EXCEPTION 'stream %: it is over, so what is known of it can only go', OLD."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."channelId" IS DISTINCT FROM OLD."channelId" THEN
        SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = OLD."postId" FOR UPDATE;
        IF now_is = 'locked' OR EXISTS (SELECT FROM "StreamsStopped" WHERE "postId" = OLD."postId" AND "endedAt" IS NULL)
                OR EXISTS (SELECT FROM "CreatorReport" WHERE "postId" = OLD."postId" AND "reason" = 'child' AND "closedAt" IS NULL) THEN
            RAISE EXCEPTION 'stream %: it keeps its channel until a person has answered', OLD."postId"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        PERFORM FROM "CreatorChannel" WHERE "id" = OLD."channelId" AND "unlinkedAt" IS NOT NULL FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'stream %: its channel is linked', OLD."postId"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    ELSE
        SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = OLD."postId";
    END IF;
    IF (NEW."endedAt" IS NULL) <> (now_is = 'live') THEN
        RAISE EXCEPTION 'stream %: its post is %, and moves first', OLD."postId", now_is
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "LiveStream_moves" BEFORE UPDATE OR DELETE ON "LiveStream"
    FOR EACH ROW EXECUTE FUNCTION "LiveStream_moves"();

CREATE TRIGGER "LiveStream_moves_truncate" BEFORE TRUNCATE ON "LiveStream"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('LiveStream');

-- A stop is about a stream of that person that was taken down or locked. Somebody ends it once, and never while that stream is locked: the
-- Owner answers first. Both take the post's lock, so a lock in the same moment finds the stop still open, or adds one of its own.
-- It goes only with a closed account, and not while that stream is locked. How long after the account it goes is the sweep's.
CREATE FUNCTION "StreamsStopped_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    post "CreatorPost"%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT * INTO post FROM "CreatorPost" WHERE "id" = OLD."postId" FOR NO KEY UPDATE;
        IF post."state" = 'locked' OR NOT EXISTS (SELECT FROM "User" WHERE "id" = OLD."userId" AND "status" = 'deleted') THEN
            RAISE EXCEPTION 'stop of %: it goes only with a closed account, and not while that stream is locked', OLD."postId"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF OLD."endedAt" IS NOT NULL OR to_jsonb(NEW) - '{endedAt,endedById}'::text[] <> to_jsonb(OLD) - '{endedAt,endedById}'::text[] THEN
            RAISE EXCEPTION 'stop of %: it ends once, and nothing else about it changes', OLD."postId"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    END IF;
    SELECT * INTO post FROM "CreatorPost" WHERE "id" = NEW."postId" FOR NO KEY UPDATE;
    IF TG_OP = 'INSERT' THEN
        IF (post."kind" = 'stream' AND post."state" IN ('taken_down', 'locked') AND post."creatorUserId" = NEW."userId" AND NEW."endedAt" IS NULL) IS NOT TRUE THEN
            RAISE EXCEPTION 'stop of %: it starts open, for a stream of theirs that was taken down or locked', NEW."postId"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    ELSIF post."state" = 'locked' THEN
        RAISE EXCEPTION 'stop of %: that stream is locked, so the Owner answers first', NEW."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "StreamsStopped_starts" BEFORE INSERT ON "StreamsStopped"
    FOR EACH ROW EXECUTE FUNCTION "StreamsStopped_moves"();

CREATE TRIGGER "StreamsStopped_moves" BEFORE UPDATE OR DELETE ON "StreamsStopped"
    FOR EACH ROW EXECUTE FUNCTION "StreamsStopped_moves"();

CREATE TRIGGER "StreamsStopped_moves_truncate" BEFORE TRUNCATE ON "StreamsStopped"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('StreamsStopped');

-- A stream's post, its row and its stop agree once all of a change is in. It has a row, which is open exactly while the post is live. A locked
-- one has an open stop, and so does one that was just taken down. It asks how the post is now and not how it was then, because a post can move
-- twice before COMMIT. A stop that somebody ends later, an answer that it isn't harm, and a post that is put back ask for nothing more.
CREATE FUNCTION "CreatorPost_stream_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    now_is "CreatorPostState";
    stops boolean;
BEGIN
    SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = NEW."id";
    IF NOT EXISTS (SELECT FROM "LiveStream" WHERE "postId" = NEW."id" AND ("endedAt" IS NULL) = (now_is = 'live')) THEN
        RAISE EXCEPTION 'post %: it is %, and no row of its stream agrees', NEW."id", now_is
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    stops := now_is = 'locked';
    IF TG_OP = 'UPDATE' THEN
        stops := stops OR now_is = 'taken_down' AND NEW."state" = 'taken_down' AND OLD."state" IN ('live', 'ended');
    END IF;
    IF stops AND NOT EXISTS (SELECT FROM "StreamsStopped" WHERE "postId" = NEW."id" AND "endedAt" IS NULL) THEN
        RAISE EXCEPTION 'post %: it is %, and its creator is not stopped', NEW."id", now_is
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "CreatorPost_stream_whole" AFTER INSERT OR UPDATE OF "state" ON "CreatorPost"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW WHEN (NEW."kind" = 'stream') EXECUTE FUNCTION "CreatorPost_stream_whole"();

COMMIT;
