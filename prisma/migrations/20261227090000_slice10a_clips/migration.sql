-- What creators post: fan clips and streams, what people did with them, and what a creator was told. It only creates, and nothing reads
-- it yet. A later file adds the streams' own rows, and points at `CreatorPost`.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "CreatorPostKind" AS ENUM ('clip', 'stream');

CREATE TYPE "CreatorPostState" AS ENUM ('draft', 'making', 'waiting', 'failed', 'sent_back', 'shown', 'live', 'ended', 'taken_down', 'locked', 'deleted');

CREATE TYPE "FanClipFailure" AS ENUM ('too_short', 'too_long', 'too_slow', 'unreadable', 'ours');

CREATE TYPE "CreatorNoticeKind" AS ENUM ('shown', 'sent_back', 'failed', 'taken_down', 'hidden', 'back', 'streams_stopped', 'streams_on');

CREATE TABLE "CreatorPost" (
    "id" TEXT NOT NULL,
    "kind" "CreatorPostKind" NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "state" "CreatorPostState" NOT NULL,
    "why" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL,
    "sentAt" TIMESTAMPTZ,
    "shownAt" TIMESTAMPTZ,
    "lockedAt" TIMESTAMPTZ,

    CONSTRAINT "CreatorPost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LockedPostDeleted" (
    "postId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "LockedPostDeleted_pkey" PRIMARY KEY ("postId")
);

CREATE TABLE "FanClip" (
    "postId" TEXT NOT NULL,
    "says" TEXT,
    "failed" "FanClipFailure",
    "type" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "durationMs" INTEGER,
    "sizes" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    "encodedAt" TIMESTAMPTZ,
    "tries" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "FanClip_pkey" PRIMARY KEY ("postId")
);

CREATE TABLE "CreatorMark" (
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "kind" "MarkKind" NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CreatorMark_pkey" PRIMARY KEY ("userId", "postId", "kind")
);

CREATE TABLE "CreatorReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "closedAt" TIMESTAMPTZ,
    "closedAs" TEXT,

    CONSTRAINT "CreatorReport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CreatorNotice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "CreatorNoticeKind" NOT NULL,
    "postId" TEXT,
    "gameId" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CreatorNotice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FanClipsOff" (
    "gameId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "FanClipsOff_pkey" PRIMARY KEY ("gameId")
);

-- `played` is how often Play was tapped from that post that day. Both are counts, with nothing about who.
CREATE TABLE "PostDay" (
    "postId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "watched" INTEGER NOT NULL DEFAULT 0,
    "played" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PostDay_pkey" PRIMARY KEY ("postId", "day")
);

CREATE INDEX "CreatorPost_gameId_state_shownAt_idx" ON "CreatorPost"("gameId", "state", "shownAt");

CREATE INDEX "CreatorPost_creatorUserId_createdAt_idx" ON "CreatorPost"("creatorUserId", "createdAt");

CREATE INDEX "CreatorPost_state_sentAt_idx" ON "CreatorPost"("state", "sentAt");

CREATE INDEX "CreatorMark_postId_kind_idx" ON "CreatorMark"("postId", "kind");

CREATE INDEX "CreatorMark_userId_kind_at_idx" ON "CreatorMark"("userId", "kind", "at");

CREATE UNIQUE INDEX "CreatorReport_userId_postId_key" ON "CreatorReport"("userId", "postId");

-- What waits for a person, by post.
CREATE INDEX "CreatorReport_open_idx" ON "CreatorReport"("postId") WHERE "closedAt" IS NULL;

-- What the newest answer to one person's harm reports was.
CREATE INDEX "CreatorReport_child_idx" ON "CreatorReport"("userId", "closedAt") WHERE "reason" = 'child';

CREATE INDEX "CreatorNotice_userId_at_idx" ON "CreatorNotice"("userId", "at");

CREATE INDEX "CreatorNotice_at_idx" ON "CreatorNotice"("at");

-- `Game` before `User`, as deleting an account writes to them.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "LockedPostDeleted" ADD CONSTRAINT "LockedPostDeleted_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorMark" ADD CONSTRAINT "CreatorMark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorMark" ADD CONSTRAINT "CreatorMark_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorNotice" ADD CONSTRAINT "CreatorNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorNotice" ADD CONSTRAINT "CreatorNotice_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CreatorNotice" ADD CONSTRAINT "CreatorNotice_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FanClipsOff" ADD CONSTRAINT "FanClipsOff_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PostDay" ADD CONSTRAINT "PostDay_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Only a stream is live or over. Both kinds can be taken down and locked, and the rest is a clip's.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_kind_check"
    CHECK ("state" IN ('taken_down', 'locked') OR ("kind" = 'stream') = ("state" IN ('live', 'ended')));

ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_locked_check"
    CHECK (("state" = 'locked') = ("lockedAt" IS NOT NULL));

-- A clip has a time it was sent from then on, and a post has a time it was shown once people could see it. A locked or deleted one has
-- what it had before.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_times_check"
    CHECK (("state" = 'deleted' OR ("sentAt" IS NOT NULL) = ("kind" = 'clip' AND "state" <> 'draft'))
        AND ("state" IN ('locked', 'deleted') OR ("shownAt" IS NOT NULL) = ("state" IN ('shown', 'live', 'ended', 'taken_down'))));

-- One sent back or taken down says why, as a short word, and only those do. A locked one keeps what it said before.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_why_check"
    CHECK ("why" ~ '^[a-z][a-z_]{1,31}$' AND ("state" = 'locked' OR ("why" IS NOT NULL) = ("state" IN ('sent_back', 'taken_down'))));

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_says_check"
    CHECK (char_length("says") BETWEEN 1 AND 100);

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_bytes_check"
    CHECK ("bytes" BETWEEN 1 AND 95000000);

-- 15 to 60 seconds, with half a second of grace at the top.
ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_durationMs_check"
    CHECK ("durationMs" BETWEEN 15000 AND 60500);

-- An encoded clip has its sizes. A lock empties `encodedAt`, and the sizes may stay written until they are made again.
ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_sizes_check"
    CHECK ("sizes" <@ ARRAY[240, 360, 480, 720, 1080] AND ("encodedAt" IS NULL OR cardinality("sizes") > 0));

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_reason_check"
    CHECK ("reason" ~ '^[a-z][a-z_]{1,31}$');

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_note_check"
    CHECK (char_length("note") <= 500);

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_closed_check"
    CHECK (("closedAt" IS NULL) = ("closedAs" IS NULL) AND "closedAs" ~ '^[a-z][a-z_]{1,31}$');

ALTER TABLE "PostDay" ADD CONSTRAINT "PostDay_counts_check"
    CHECK ("watched" >= 0 AND "played" >= 0);

-- Every move, and every column that may change with one. `sent_back>shown` is for a person's look, which isn't built. A new clip in place
-- of one that was sent back or failed is the same post, and goes to `making` again.
CREATE TRIGGER "CreatorPost_forward_only" BEFORE UPDATE OR DELETE ON "CreatorPost"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('CreatorPost',
        'draft>making draft>deleted '
        'making>waiting making>failed making>deleted '
        'waiting>shown waiting>sent_back waiting>failed waiting>locked waiting>deleted '
        'failed>making failed>deleted '
        'sent_back>making sent_back>shown sent_back>locked sent_back>deleted '
        'shown>taken_down shown>locked shown>deleted '
        'live>ended live>taken_down live>locked '
        'ended>taken_down ended>locked '
        'taken_down>shown taken_down>ended taken_down>locked taken_down>deleted '
        'locked>shown locked>sent_back locked>taken_down locked>ended locked>deleted',
        'why sentAt shownAt lockedAt');

CREATE TRIGGER "CreatorPost_forward_only_truncate" BEFORE TRUNCATE ON "CreatorPost"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorPost');

-- Which of those columns may change with which move, and where a locked post goes. Its reason and its time say what it was: with both it
-- was taken down, with a reason alone it was sent back, and with a time alone people could see it. It goes back there, and a stream that
-- was live is over. With neither it was waiting, and the rest of its look says. One that its creator deleted meanwhile is gone, whatever
-- it was: a clip is deleted, and a stream is over.
CREATE FUNCTION "CreatorPost_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[];
    goes text[];
BEGIN
    IF NEW."state" = OLD."state" THEN
        RETURN NEW;
    END IF;
    may := ARRAY['state'] || CASE
        WHEN NEW."state" IN ('waiting', 'failed') THEN ARRAY[]::text[]
        WHEN NEW."state" = 'locked' THEN ARRAY['lockedAt']
        WHEN NEW."state" = 'making' THEN ARRAY['sentAt', 'why']
        WHEN NEW."state" = 'shown' AND OLD."shownAt" IS NULL THEN ARRAY['shownAt', 'why']
        ELSE ARRAY['why'] END;
    IF OLD."state" = 'locked' THEN
        may := may || ARRAY['lockedAt'];
        goes := CASE
            WHEN EXISTS (SELECT FROM "LockedPostDeleted" WHERE "postId" = OLD."id")
                THEN ARRAY[CASE WHEN OLD."kind" = 'clip' THEN 'deleted' ELSE 'ended' END]
            WHEN OLD."why" IS NOT NULL AND OLD."shownAt" IS NOT NULL THEN ARRAY['taken_down']
            WHEN OLD."why" IS NOT NULL THEN ARRAY['sent_back']
            WHEN OLD."kind" = 'stream' THEN ARRAY['ended']
            WHEN OLD."shownAt" IS NOT NULL THEN ARRAY['shown']
            ELSE ARRAY['shown', 'sent_back'] END;
        IF NOT (NEW."state"::text = ANY (goes)) THEN
            RAISE EXCEPTION 'post %: from its lock it goes to %, not to %', OLD."id", array_to_string(goes, ' or '), NEW."state"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    END IF;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'post %: moving % → % may only change %', OLD."id", OLD."state", NEW."state", array_to_string(may, ', ')
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorPost_moves" BEFORE UPDATE ON "CreatorPost"
    FOR EACH ROW EXECUTE FUNCTION "CreatorPost_moves"();

-- Only a locked post gets one: any other is deleted at once. It takes the post's lock first, so a deletion and the Owner's answer in the
-- same moment come one after the other, and the second sees the first.
CREATE FUNCTION "LockedPostDeleted_locked"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    now_is "CreatorPostState";
BEGIN
    SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = NEW."postId" FOR NO KEY UPDATE;
    IF now_is IS DISTINCT FROM 'locked' THEN
        RAISE EXCEPTION 'post % is not locked', NEW."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "LockedPostDeleted_locked" BEFORE INSERT ON "LockedPostDeleted"
    FOR EACH ROW EXECUTE FUNCTION "LockedPostDeleted_locked"();

CREATE TRIGGER "LockedPostDeleted_append_only" BEFORE UPDATE OR DELETE ON "LockedPostDeleted"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('LockedPostDeleted');

CREATE TRIGGER "LockedPostDeleted_append_only_truncate" BEFORE TRUNCATE ON "LockedPostDeleted"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('LockedPostDeleted');

-- A report can be changed until a person has answered it. After that it can only go, with the account that made it.
CREATE TRIGGER "CreatorReport_answered" BEFORE UPDATE ON "CreatorReport"
    FOR EACH ROW WHEN (OLD."closedAt" IS NOT NULL) EXECUTE FUNCTION reject_append_only_change('CreatorReport');

COMMIT;
