-- A creator's channels on Twitch and Kick, the trips out to link one, and what a stream has that a clip doesn't. It only creates, and nothing
-- reads it yet. Which place a channel is on is text with a check on its shape, so another place needs no change here.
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
    "usedAt" TIMESTAMPTZ,

    CONSTRAINT "ChannelAsk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LiveStream" (
    "postId" TEXT NOT NULL,
    "channelId" TEXT,
    "place" TEXT NOT NULL,
    "startedAt" TIMESTAMPTZ NOT NULL,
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

-- One channel, one member, also while a channel that was unlinked is kept.
CREATE UNIQUE INDEX "CreatorChannel_place_placeUserId_key" ON "CreatorChannel"("place", "placeUserId");

-- One of each place for each member. One that is kept out of sight doesn't count.
CREATE UNIQUE INDEX "CreatorChannel_linked_key" ON "CreatorChannel"("userId", "place") WHERE "unlinkedAt" IS NULL;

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

ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_place_check"
    CHECK ("place" ~ '^[a-z][a-z_]{1,31}$');

-- The state itself is only in the address. The proof is what PKCE allows.
ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_proof_check"
    CHECK ("stateHash" ~ '^[0-9a-f]{64}$' AND "verifier" ~ '^[A-Za-z0-9._~-]{43,128}$');

-- A late return uses nothing.
ALTER TABLE "ChannelAsk" ADD CONSTRAINT "ChannelAsk_used_check"
    CHECK ("usedAt" < "until");

ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_said_check"
    CHECK (char_length("title") BETWEEN 1 AND 300 AND "watching" >= 0);

-- Somebody let them on again, and the row says who.
ALTER TABLE "StreamsStopped" ADD CONSTRAINT "StreamsStopped_ended_check"
    CHECK (("endedAt" IS NULL) = ("endedById" IS NULL));

-- A trip out is used once, and nothing else about it changes. It can be deleted at any time.
CREATE TRIGGER "ChannelAsk_used_once" BEFORE UPDATE ON "ChannelAsk"
    FOR EACH ROW WHEN (OLD."usedAt" IS NOT NULL OR to_jsonb(NEW) - 'usedAt' <> to_jsonb(OLD) - 'usedAt')
    EXECUTE FUNCTION reject_append_only_change('ChannelAsk');

-- Whose channel it is and which one never change. Its name does, and when we asked, and whether the place still has it. Unlinking deletes the
-- row, and only one that must stay gets `unlinkedAt`: a stream of it is locked, or somebody said that one could harm a child and nobody has
-- answered. From then on nothing in it changes, because it is all that says whose stream that was.
CREATE FUNCTION "CreatorChannel_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[] := CASE
        WHEN OLD."unlinkedAt" IS NOT NULL THEN ARRAY[]::text[]
        WHEN NEW."unlinkedAt" IS NOT NULL THEN ARRAY['unlinkedAt']
        ELSE ARRAY['name', 'askedAt', 'goneAt'] END;
BEGIN
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'channel %: only these may change now: %', OLD."id", array_to_string(may, ', ')
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF OLD."unlinkedAt" IS NULL AND NEW."unlinkedAt" IS NOT NULL THEN
        IF EXISTS (SELECT FROM "LiveStream" WHERE "channelId" = OLD."id" AND "endedAt" IS NULL) THEN
            RAISE EXCEPTION 'channel %: a stream of it is still open', OLD."id"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        IF NOT EXISTS (SELECT FROM "LiveStream" s JOIN "CreatorPost" p ON p."id" = s."postId" WHERE s."channelId" = OLD."id" AND (p."state" = 'locked'
                OR EXISTS (SELECT FROM "CreatorReport" r WHERE r."postId" = p."id" AND r."reason" = 'child' AND r."closedAt" IS NULL))) THEN
            RAISE EXCEPTION 'channel %: nothing needs it any more, so it is deleted and not kept', OLD."id"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorChannel_moves" BEFORE UPDATE ON "CreatorChannel"
    FOR EACH ROW EXECUTE FUNCTION "CreatorChannel_moves"();

-- A stream starts open, for a post that is live, on a linked channel of the one who posted it. It takes the channel's lock, so a stream that
-- starts and an unlink in the same moment come one after the other.
CREATE FUNCTION "LiveStream_starts"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    channel "CreatorChannel"%ROWTYPE;
    post "CreatorPost"%ROWTYPE;
BEGIN
    SELECT * INTO channel FROM "CreatorChannel" WHERE "id" = NEW."channelId" FOR SHARE;
    SELECT * INTO post FROM "CreatorPost" WHERE "id" = NEW."postId";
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

-- While a stream is open only what the place says of it changes, and when it was last seen. It ends once, right after its post has left `live`,
-- so whoever ends one has the post's lock first. After that the place's words and the channel can only go. The channel can't while the post is
-- locked, or while somebody says that it could harm a child and nobody has answered. The row itself stays.
CREATE FUNCTION "LiveStream_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[];
    now_is "CreatorPostState";
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'LiveStream rows are never deleted' USING ERRCODE = 'restrict_violation';
    END IF;
    may := CASE
        WHEN OLD."endedAt" IS NOT NULL THEN ARRAY['title', 'watching', 'channelId']
        WHEN NEW."endedAt" IS NOT NULL THEN ARRAY['endedAt', 'title', 'watching', 'channelId']
        ELSE ARRAY['seenAt', 'title', 'watching'] END;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'stream %: only these may change now: %', OLD."postId", array_to_string(may, ', ')
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."endedAt" IS NOT NULL AND (NEW."title" IS DISTINCT FROM OLD."title" AND NEW."title" IS NOT NULL
            OR NEW."watching" IS DISTINCT FROM OLD."watching" AND NEW."watching" IS NOT NULL
            OR NEW."channelId" IS DISTINCT FROM OLD."channelId" AND NEW."channelId" IS NOT NULL) THEN
        RAISE EXCEPTION 'stream %: it is over, so what is known of it can only go', OLD."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF NEW."channelId" IS DISTINCT FROM OLD."channelId" THEN
        SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = OLD."postId" FOR UPDATE;
        IF now_is = 'locked' OR EXISTS (SELECT FROM "CreatorReport" WHERE "postId" = OLD."postId" AND "reason" = 'child' AND "closedAt" IS NULL) THEN
            RAISE EXCEPTION 'stream %: it keeps its channel until a person has answered', OLD."postId"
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
CREATE FUNCTION "StreamsStopped_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    post "CreatorPost"%ROWTYPE;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'StreamsStopped rows are never deleted' USING ERRCODE = 'restrict_violation';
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

COMMIT;
