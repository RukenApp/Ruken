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
    "lockedFrom" "CreatorPostState",
    "round" INTEGER NOT NULL DEFAULT 1,
    "why" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL,
    "sentAt" TIMESTAMPTZ,
    "shownAt" TIMESTAMPTZ,
    "lockedAt" TIMESTAMPTZ,

    CONSTRAINT "CreatorPost_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PostGone" (
    "postId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PostGone_pkey" PRIMARY KEY ("postId")
);

CREATE TABLE "FanClip" (
    "postId" TEXT NOT NULL,
    "round" INTEGER NOT NULL DEFAULT 1,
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

ALTER TABLE "PostGone" ADD CONSTRAINT "PostGone_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CreatorPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- In the checks below, a locked post counts as what it was when it was locked.

-- Only a stream is live or over. Both kinds can be taken down, locked and deleted, and the rest is a clip's.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_kind_check"
    CHECK (coalesce("lockedFrom", "state") IN ('taken_down', 'deleted') OR ("kind" = 'stream') = (coalesce("lockedFrom", "state") IN ('live', 'ended')));

-- A locked post says since when and what it was, and no other post does.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_locked_check"
    CHECK (("state" = 'locked') = ("lockedAt" IS NOT NULL) AND ("state" = 'locked') = ("lockedFrom" IS NOT NULL)
        AND "lockedFrom" IN ('waiting', 'sent_back', 'shown', 'live', 'ended', 'taken_down'));

ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_round_check"
    CHECK ("round" >= 1 AND ("kind" = 'clip' OR "round" = 1));

-- A clip has a time it was sent from then on, and a post has a time it was shown once people could see it.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_times_check"
    CHECK ("state" = 'deleted' OR (("sentAt" IS NOT NULL) = ("kind" = 'clip' AND "state" <> 'draft')
        AND ("shownAt" IS NOT NULL) = (coalesce("lockedFrom", "state") IN ('shown', 'live', 'ended', 'taken_down'))));

-- One sent back or taken down says why, and only those do. The first six are what a person can say who looks at a clip.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_why_check"
    CHECK ("why" IN ('music', 'not_this_game', 'copied', 'not_for_kids', 'blurry', 'shows_you',
            'sexual', 'violence', 'hateful', 'scam', 'private_info', 'unsafe', 'unsure', 'other')
        AND ("state" = 'deleted' OR ("why" IS NOT NULL) = (coalesce("lockedFrom", "state") IN ('sent_back', 'taken_down'))));

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_says_check"
    CHECK (char_length("says") BETWEEN 1 AND 100);

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_bytes_check"
    CHECK ("bytes" BETWEEN 1 AND 95000000);

-- 15 to 60 seconds, with half a second of grace at the top.
ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_durationMs_check"
    CHECK ("durationMs" BETWEEN 15000 AND 60500);

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_sizes_check"
    CHECK ("sizes" <@ ARRAY[240, 360, 480, 720, 1080] AND (cardinality("sizes") = 0) = ("encodedAt" IS NULL));

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_reason_check"
    CHECK ("reason" IN ('not_this_game', 'not_for_kids', 'hateful', 'scam', 'copied', 'private_info', 'child', 'other'));

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_note_check"
    CHECK (char_length("note") <= 500);

ALTER TABLE "CreatorReport" ADD CONSTRAINT "CreatorReport_closed_check"
    CHECK (("closedAt" IS NULL) = ("closedAs" IS NULL) AND "closedAs" IN ('left_up', 'taken_down', 'locked', 'gone'));

ALTER TABLE "PostDay" ADD CONSTRAINT "PostDay_counts_check"
    CHECK ("watched" >= 0 AND "played" >= 0);

-- Its trigger lists every move, each with the columns that may change with it. A way out of `locked` has three words, with what the
-- post was in the middle: `locked>shown>shown` was in the feed and is again.
CREATE FUNCTION "CreatorPost_forward_only"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    move text;
    may text[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'CreatorPost rows are never deleted' USING ERRCODE = 'restrict_violation';
    END IF;
    IF NEW."state" = OLD."state" THEN
        IF to_jsonb(NEW) IS DISTINCT FROM to_jsonb(OLD) THEN
            RAISE EXCEPTION 'CreatorPost: a row changes only when its state moves' USING ERRCODE = 'restrict_violation';
        END IF;
        RETURN NEW;
    END IF;
    move := concat_ws('>', OLD."state", OLD."lockedFrom", NEW."state");
    SELECT string_to_array(listed, ' ') INTO may FROM unnest(TG_ARGV) AS listed WHERE split_part(listed, ' ', 1) = move;
    IF may IS NULL THEN
        RAISE EXCEPTION 'CreatorPost: moving % is not allowed', replace(move, '>', ' → ') USING ERRCODE = 'restrict_violation';
    END IF;
    may := may[2:] || ARRAY['state'];
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'CreatorPost: moving % may only change %', replace(move, '>', ' → '), array_to_string(may, ', ')
            USING ERRCODE = 'restrict_violation';
    END IF;
    IF NEW."state" = 'locked' AND NEW."lockedFrom" IS DISTINCT FROM OLD."state" THEN
        RAISE EXCEPTION 'CreatorPost: a locked post says what it was' USING ERRCODE = 'restrict_violation';
    END IF;
    IF NEW."round" <> OLD."round" + (OLD."state" IN ('sent_back', 'failed') AND NEW."state" = 'making')::integer THEN
        RAISE EXCEPTION 'CreatorPost: a new clip is one round more' USING ERRCODE = 'restrict_violation';
    END IF;
    IF OLD."state" = 'locked' AND (NEW."state" = 'deleted') <> EXISTS (SELECT FROM "PostGone" WHERE "postId" = OLD."id") THEN
        RAISE EXCEPTION 'CreatorPost: a locked post ends as deleted when its creator deleted it, and only then' USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NEW;
END;
$$;

-- `sent_back>shown` is for a person's look, which isn't built. A new clip in place of one that was sent back or failed is the same post.
CREATE TRIGGER "CreatorPost_forward_only" BEFORE UPDATE OR DELETE ON "CreatorPost"
    FOR EACH ROW EXECUTE FUNCTION "CreatorPost_forward_only"(
        'draft>making sentAt',
        'draft>deleted',
        'making>waiting',
        'making>failed',
        'making>deleted',
        'waiting>shown shownAt',
        'waiting>sent_back why',
        'waiting>failed',
        'waiting>locked lockedAt lockedFrom',
        'waiting>deleted',
        'failed>making round sentAt',
        'failed>deleted',
        'sent_back>making round sentAt why',
        'sent_back>shown shownAt why',
        'sent_back>locked lockedAt lockedFrom',
        'sent_back>deleted',
        'shown>taken_down why',
        'shown>locked lockedAt lockedFrom',
        'shown>deleted',
        'live>ended',
        'live>taken_down why',
        'live>locked lockedAt lockedFrom',
        'ended>taken_down why',
        'ended>locked lockedAt lockedFrom',
        'ended>deleted',
        'taken_down>shown why',
        'taken_down>ended why',
        'taken_down>locked lockedAt lockedFrom',
        'taken_down>deleted',
        'locked>waiting>shown lockedAt lockedFrom shownAt',
        'locked>waiting>sent_back lockedAt lockedFrom why',
        'locked>waiting>deleted lockedAt lockedFrom',
        'locked>sent_back>sent_back lockedAt lockedFrom',
        'locked>sent_back>deleted lockedAt lockedFrom',
        'locked>shown>shown lockedAt lockedFrom',
        'locked>shown>deleted lockedAt lockedFrom',
        'locked>live>ended lockedAt lockedFrom',
        'locked>live>deleted lockedAt lockedFrom',
        'locked>ended>ended lockedAt lockedFrom',
        'locked>ended>deleted lockedAt lockedFrom',
        'locked>taken_down>taken_down lockedAt lockedFrom',
        'locked>taken_down>deleted lockedAt lockedFrom');

CREATE TRIGGER "CreatorPost_forward_only_truncate" BEFORE TRUNCATE ON "CreatorPost"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorPost');

-- Only a locked post has one: any other is deleted at once. It takes the post's lock first, so a deletion and the Owner's answer in the
-- same moment come one after the other, and the second sees the first.
CREATE FUNCTION "PostGone_locked"() RETURNS trigger LANGUAGE plpgsql AS $$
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

CREATE TRIGGER "PostGone_locked" BEFORE INSERT ON "PostGone"
    FOR EACH ROW EXECUTE FUNCTION "PostGone_locked"();

CREATE TRIGGER "PostGone_append_only" BEFORE UPDATE OR DELETE ON "PostGone"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('PostGone');

CREATE TRIGGER "PostGone_append_only_truncate" BEFORE TRUNCATE ON "PostGone"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PostGone');

-- What our AI looked at is what people see. The words and the file are written in a draft, and what the encoder found while the clip is
-- made. A new file comes in once, after its post moved to `making` with one round more, and nothing found in the old one stays. The
-- words go when the clip is deleted.
CREATE FUNCTION "FanClip_as_sent"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    post "CreatorPost"%ROWTYPE;
    facts constant text[] := ARRAY['failed', 'width', 'height', 'durationMs', 'sizes', 'encodedAt', 'tries'];
    may text[] := ARRAY[]::text[];
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'fan clip % is never deleted', OLD."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    SELECT * INTO post FROM "CreatorPost" WHERE "id" = OLD."postId";
    IF post."state" = 'draft' THEN
        may := ARRAY['says', 'type', 'bytes'];
    ELSIF post."state" = 'making' AND NEW."round" = post."round" THEN
        IF NEW."round" = OLD."round" THEN
            may := facts;
        ELSIF num_nonnulls(NEW."failed", NEW."width", NEW."height", NEW."durationMs", NEW."encodedAt") = 0 AND NEW."tries" = 0 THEN
            may := facts || ARRAY['round', 'type', 'bytes'];
        END IF;
    ELSIF post."state" = 'waiting' THEN
        may := ARRAY['failed'];
    ELSIF post."state" = 'deleted' AND NEW."says" IS NULL THEN
        may := ARRAY['says'];
    END IF;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'fan clip %: what was sent stays as it was sent', OLD."postId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "FanClip_as_sent" BEFORE UPDATE OR DELETE ON "FanClip"
    FOR EACH ROW EXECUTE FUNCTION "FanClip_as_sent"();

CREATE TRIGGER "FanClip_as_sent_truncate" BEFORE TRUNCATE ON "FanClip"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('FanClip');

-- A report can be changed until a person has answered it. After that it can only go, with the account that made it.
CREATE TRIGGER "CreatorReport_answered" BEFORE UPDATE ON "CreatorReport"
    FOR EACH ROW WHEN (OLD."closedAt" IS NOT NULL) EXECUTE FUNCTION reject_append_only_change('CreatorReport');

COMMIT;
