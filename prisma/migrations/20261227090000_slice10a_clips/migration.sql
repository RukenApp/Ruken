-- What creators post: fan clips and streams, what people did with them, and what a creator was told. It only creates, and nothing reads
-- it yet. A later file adds the streams' own rows, and points at `CreatorPost`.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "CreatorPostKind" AS ENUM ('clip', 'stream');

CREATE TYPE "CreatorPostState" AS ENUM ('draft', 'making', 'waiting', 'failed', 'sent_back', 'shown', 'live', 'ended', 'taken_down', 'locked', 'deleted');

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
    "downAt" TIMESTAMPTZ,
    "downById" TEXT,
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
    "uploads" INTEGER NOT NULL DEFAULT 0,
    "round" INTEGER NOT NULL DEFAULT 0,
    "cameAt" TIMESTAMPTZ,
    "says" TEXT,
    "failed" TEXT,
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

CREATE TABLE "FanClipSent" (
    "postId" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "FanClipSent_pkey" PRIMARY KEY ("postId", "round")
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
    "kind" TEXT NOT NULL,
    "why" TEXT,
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

CREATE INDEX "CreatorPost_creatorUserId_shownAt_idx" ON "CreatorPost"("creatorUserId", "shownAt");

CREATE INDEX "CreatorPost_state_sentAt_idx" ON "CreatorPost"("state", "sentAt");

-- How many clips came in on a day.
CREATE INDEX "FanClipSent_at_idx" ON "FanClipSent"("at");

-- A post's `sentAt` names one of its clips, so no two of them were sent at the same time.
CREATE UNIQUE INDEX "FanClipSent_postId_at_key" ON "FanClipSent"("postId", "at");

CREATE INDEX "CreatorMark_postId_kind_idx" ON "CreatorMark"("postId", "kind");

CREATE INDEX "CreatorMark_userId_kind_at_idx" ON "CreatorMark"("userId", "kind", "at");

CREATE INDEX "CreatorReport_userId_postId_idx" ON "CreatorReport"("userId", "postId");

-- A person reports a post once, and once more if it could harm a child: an answer about something else doesn't stop them from saying so.
CREATE UNIQUE INDEX "CreatorReport_other_key" ON "CreatorReport"("userId", "postId") WHERE "reason" <> 'child';

CREATE UNIQUE INDEX "CreatorReport_child_key" ON "CreatorReport"("userId", "postId") WHERE "reason" = 'child';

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

ALTER TABLE "FanClipSent" ADD CONSTRAINT "FanClipSent_postId_fkey" FOREIGN KEY ("postId") REFERENCES "FanClip"("postId") ON DELETE RESTRICT ON UPDATE CASCADE;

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

-- One sent back or taken down says why, as a short word, and only those do. A locked or deleted one keeps what it said before.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_why_check"
    CHECK ("why" ~ '^[a-z][a-z_]{1,31}$' AND ("state" IN ('locked', 'deleted') OR ("why" IS NOT NULL) = ("state" IN ('sent_back', 'taken_down'))));

-- One that people could see and that has a reason was taken down, whatever its state is now. It says when and by whom, so each time can be
-- asked about once, somebody else answers, and nobody is paid for it.
ALTER TABLE "CreatorPost" ADD CONSTRAINT "CreatorPost_down_check"
    CHECK (("downAt" IS NOT NULL) = ("why" IS NOT NULL AND "shownAt" IS NOT NULL) AND ("downAt" IS NULL) = ("downById" IS NULL));

-- Each upload takes the next number when it starts, and the clip has the number of the one whose file is here. Before the first there is none.
ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_round_check"
    CHECK ("round" BETWEEN 0 AND "uploads" AND ("round" > 0 OR "cameAt" IS NULL));

ALTER TABLE "FanClipSent" ADD CONSTRAINT "FanClipSent_round_check"
    CHECK ("round" >= 1);

ALTER TABLE "FanClip" ADD CONSTRAINT "FanClip_failed_check"
    CHECK ("failed" ~ '^[a-z][a-z_]{1,31}$');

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

ALTER TABLE "CreatorNotice" ADD CONSTRAINT "CreatorNotice_kind_check"
    CHECK ("kind" ~ '^[a-z][a-z_]{1,31}$');

-- A line that has a reason to give keeps it, because the post it is about can get another one, or none.
ALTER TABLE "CreatorNotice" ADD CONSTRAINT "CreatorNotice_why_check"
    CHECK ("why" ~ '^[a-z][a-z_]{1,31}$' AND ("kind" NOT IN ('sent_back', 'failed', 'taken_down') OR "why" IS NOT NULL));

ALTER TABLE "PostDay" ADD CONSTRAINT "PostDay_counts_check"
    CHECK ("watched" >= 0 AND "played" >= 0);

-- A post starts at its start, and goes everywhere else by a move. Without this, one wrong INSERT would show a clip nobody looked at.
CREATE FUNCTION "CreatorPost_starts"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW."state"::text <> (CASE WHEN NEW."kind" = 'clip' THEN 'draft' ELSE 'live' END) THEN
        RAISE EXCEPTION 'post %: a clip starts as a draft and a stream as live, not as %', NEW."id", NEW."state"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorPost_starts" BEFORE INSERT ON "CreatorPost"
    FOR EACH ROW EXECUTE FUNCTION "CreatorPost_starts"();

-- Every move, and every column that may change with one. `sent_back>shown` is for a person's look, which isn't built. A new clip in place
-- of one that was sent back or failed is the same post, and goes to `making` again. `failed>locked` is for a look that answers after its day.
CREATE TRIGGER "CreatorPost_forward_only" BEFORE UPDATE OR DELETE ON "CreatorPost"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('CreatorPost',
        'draft>making draft>deleted '
        'making>waiting making>failed making>deleted '
        'waiting>shown waiting>sent_back waiting>failed waiting>locked waiting>deleted '
        'failed>making failed>locked failed>deleted '
        'sent_back>making sent_back>shown sent_back>locked sent_back>deleted '
        'shown>taken_down shown>locked shown>deleted '
        'live>ended live>taken_down live>locked '
        'ended>taken_down ended>locked '
        'taken_down>shown taken_down>ended taken_down>locked taken_down>deleted '
        'locked>shown locked>sent_back locked>taken_down locked>ended locked>deleted',
        'why sentAt shownAt downAt downById lockedAt');

CREATE TRIGGER "CreatorPost_forward_only_truncate" BEFORE TRUNCATE ON "CreatorPost"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorPost');

-- Which of those columns may change with which move, and where a locked post goes. Its reason and its time say what it was: with both it
-- was taken down, with a reason alone it was sent back, and with a time alone people could see it. It goes back there with the reason it
-- had, and a stream that was live is over. With neither it still waited for its look, or had waited too long, and the rest of that look says.
-- A clip that its creator deleted meanwhile is deleted, whatever it was. A clip goes to be made once for each time it is sent, and each
-- time has a row, so no clip goes uncounted. What is shown for the first time is the clip that was sent last, so nobody sees one that
-- wasn't looked at.
CREATE FUNCTION "CreatorPost_moves"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    may text[];
    goes text[];
BEGIN
    IF NEW."state" = OLD."state" THEN
        RETURN NEW;
    END IF;
    may := ARRAY['state'] || CASE
        WHEN NEW."state" IN ('waiting', 'failed', 'deleted') THEN ARRAY[]::text[]
        WHEN NEW."state" = 'locked' THEN ARRAY['lockedAt']
        WHEN NEW."state" = 'making' THEN ARRAY['sentAt', 'why']
        WHEN NEW."state" = 'sent_back' THEN ARRAY['why']
        WHEN NEW."state" = 'shown' AND OLD."shownAt" IS NULL THEN ARRAY['shownAt', 'why']
        ELSE ARRAY['why', 'downAt', 'downById'] END;
    IF OLD."state" = 'locked' THEN
        may := ARRAY['state', 'lockedAt'] || CASE
            WHEN NEW."state" = 'sent_back' AND OLD."why" IS NULL THEN ARRAY['why']
            WHEN NEW."state" = 'shown' AND OLD."shownAt" IS NULL THEN ARRAY['shownAt']
            ELSE ARRAY[]::text[] END;
        goes := CASE
            WHEN OLD."kind" = 'clip' AND EXISTS (SELECT FROM "LockedPostDeleted" WHERE "postId" = OLD."id") THEN ARRAY['deleted']
            WHEN OLD."downAt" IS NOT NULL THEN ARRAY['taken_down']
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
    IF (NEW."state" = 'making' OR NEW."state" = 'shown' AND OLD."shownAt" IS NULL)
        AND NOT EXISTS (SELECT FROM "FanClip" JOIN "FanClipSent" USING ("postId", "round")
            WHERE "postId" = OLD."id" AND "cameAt" IS NOT NULL AND "at" = NEW."sentAt"
                AND (NEW."state" = 'shown' OR OLD."sentAt" IS NULL OR "at" > OLD."sentAt")) THEN
        RAISE EXCEPTION 'post %: no row says that this clip was sent then', OLD."id"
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

-- Its post is a clip and no stream. What a post is never changes.
CREATE FUNCTION "FanClip_of_clip"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT FROM "CreatorPost" WHERE "id" = NEW."postId" AND "kind" <> 'clip') THEN
        RAISE EXCEPTION 'post % is no clip', NEW."postId" USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "FanClip_of_clip" BEFORE INSERT ON "FanClip"
    FOR EACH ROW EXECUTE FUNCTION "FanClip_of_clip"();

-- What was looked at is what people see. So a clip's file and its words change only while its post is a draft, was sent back or failed, and
-- its number only goes up. Another file is another number, with nothing measured yet. The words change only while the clip that is here was
-- never sent: a look can end after its day, and then the clip can still be shown, with the words that were looked at. A clip that was never
-- sent can go again, and the words of a deleted post go. What the encoder measured is written at any time. It takes the post's lock, so two
-- tabs come one after the other. Whoever writes to both rows takes the post first, or this and a move could wait for each other.
CREATE FUNCTION "FanClip_changes"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    measured CONSTANT text[] := ARRAY['failed', 'width', 'height', 'durationMs', 'sizes', 'encodedAt', 'tries'];
    may text[] := measured;
    now_is "CreatorPostState";
    never_sent boolean;
BEGIN
    IF to_jsonb(NEW) - measured = to_jsonb(OLD) - measured THEN
        RETURN NEW;
    END IF;
    SELECT "state" INTO now_is FROM "CreatorPost" WHERE "id" = OLD."postId" FOR NO KEY UPDATE;
    IF now_is = 'deleted' AND NEW."says" IS NULL THEN
        may := may || ARRAY['says'];
    ELSIF now_is IN ('draft', 'sent_back', 'failed') AND NEW."uploads" >= OLD."uploads" THEN
        may := may || ARRAY['uploads'];
        never_sent := NOT EXISTS (SELECT FROM "FanClipSent" WHERE "postId" = OLD."postId" AND "round" = NEW."round");
        IF never_sent THEN
            may := may || ARRAY['says'];
        END IF;
        IF NEW."round" > OLD."round" AND NEW."cameAt" IS NOT NULL AND NEW."tries" = 0 AND cardinality(NEW."sizes") = 0
            AND num_nonnulls(NEW."failed", NEW."width", NEW."height", NEW."durationMs", NEW."encodedAt") = 0 THEN
            may := may || ARRAY['round', 'cameAt', 'type', 'bytes'];
        ELSIF NEW."cameAt" IS NULL AND never_sent THEN
            may := may || ARRAY['cameAt'];
        END IF;
    END IF;
    IF to_jsonb(NEW) - may IS DISTINCT FROM to_jsonb(OLD) - may THEN
        RAISE EXCEPTION 'post %: while it is % its clip can''t change like that', OLD."postId", now_is
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "FanClip_changes" BEFORE UPDATE ON "FanClip"
    FOR EACH ROW EXECUTE FUNCTION "FanClip_changes"();

CREATE TRIGGER "FanClipSent_append_only" BEFORE UPDATE OR DELETE ON "FanClipSent"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('FanClipSent');

CREATE TRIGGER "FanClipSent_append_only_truncate" BEFORE TRUNCATE ON "FanClipSent"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('FanClipSent');

-- A report can be changed until a person has answered it. After that it can go, with the account that made it, and one thing about it can be
-- put right: when what it brought about was a wrong call, it says that the post was left up. When it was answered stays.
CREATE TRIGGER "CreatorReport_answered" BEFORE UPDATE ON "CreatorReport"
    FOR EACH ROW WHEN (OLD."closedAt" IS NOT NULL AND NOT (OLD."closedAs" IN ('taken_down', 'locked')
        AND NEW."closedAs" IS NOT DISTINCT FROM 'left_up' AND to_jsonb(NEW) - 'closedAs' = to_jsonb(OLD) - 'closedAs'))
    EXECUTE FUNCTION reject_append_only_change('CreatorReport');

COMMIT;
