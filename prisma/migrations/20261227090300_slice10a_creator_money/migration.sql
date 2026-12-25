-- What creators are paid: who a post brought to a game, what a studio agreed to give, whom it was paid for, what was taken back or held, and
-- questions about it. It only creates, and nothing reads it yet.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "PoolAskState" AS ENUM ('open', 'agreed', 'taken_back');

CREATE TYPE "PoolReply" AS ENUM ('yes', 'no');

CREATE TYPE "CreatorLineKind" AS ENUM ('player_back', 'player_again', 'fake', 'fake_pool');

CREATE TABLE "PlayerBrought" (
    "gameId" TEXT NOT NULL,
    "playerUserId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PlayerBrought_pkey" PRIMARY KEY ("gameId", "playerUserId")
);

CREATE TABLE "PoolAsk" (
    "id" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "percent" INTEGER NOT NULL,
    "clips" INTEGER NOT NULL,
    "state" "PoolAskState" NOT NULL DEFAULT 'open',
    "askedAt" TIMESTAMPTZ NOT NULL,
    "endedAt" TIMESTAMPTZ,

    CONSTRAINT "PoolAsk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PoolAnswer" (
    "askId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "answer" "PoolReply",
    "answeredAt" TIMESTAMPTZ,

    CONSTRAINT "PoolAnswer_pkey" PRIMARY KEY ("askId", "userId")
);

CREATE TABLE "PoolVersion" (
    "id" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "fromPeriod" TEXT NOT NULL,
    "percent" INTEGER NOT NULL,
    "clips" INTEGER NOT NULL,
    "askId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PoolVersion_pkey" PRIMARY KEY ("id")
);

-- Its key is what makes a player count once for a game, ever.
CREATE TABLE "PlayerCounted" (
    "gameId" TEXT NOT NULL,
    "playerUserId" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "moneyInId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "rules" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "PlayerCounted_pkey" PRIMARY KEY ("gameId", "playerUserId")
);

-- `cents` is always above zero, and the kind says which way it goes.
CREATE TABLE "CreatorLine" (
    "id" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "playerUserId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "kind" "CreatorLineKind" NOT NULL,
    "refId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CreatorLine_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CreatorStatement" (
    "id" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "document" JSONB NOT NULL,
    "totalsHash" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "CreatorStatement_pkey" PRIMARY KEY ("id")
);

-- Says that a `MoneyHold` is about creator pay. That hold's own `studioUserId` is the creator, and this one is the studio the pay came from.
CREATE TABLE "CreatorHold" (
    "holdId" TEXT NOT NULL,
    "studioUserId" TEXT NOT NULL,

    CONSTRAINT "CreatorHold_pkey" PRIMARY KEY ("holdId")
);

CREATE TABLE "CreatorHoldPlayer" (
    "holdId" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "playerUserId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,

    CONSTRAINT "CreatorHoldPlayer_pkey" PRIMARY KEY ("holdId", "gameId", "playerUserId")
);

CREATE TABLE "CreatorQuestion" (
    "id" TEXT NOT NULL,
    "statementId" TEXT NOT NULL,
    "lineKey" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "says" TEXT NOT NULL,
    "askedAt" TIMESTAMPTZ NOT NULL,
    "answer" TEXT,
    "answeredById" TEXT,
    "answeredAt" TIMESTAMPTZ,

    CONSTRAINT "CreatorQuestion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlayerBrought_playerUserId_idx" ON "PlayerBrought"("playerUserId");
CREATE INDEX "PlayerBrought_postId_idx" ON "PlayerBrought"("postId");
CREATE INDEX "PlayerBrought_at_idx" ON "PlayerBrought"("at");

-- One open question for a studio.
CREATE UNIQUE INDEX "PoolAsk_open_key" ON "PoolAsk"("studioUserId") WHERE "state" = 'open';
CREATE INDEX "PoolAsk_studioUserId_askedAt_idx" ON "PoolAsk"("studioUserId", "askedAt");
CREATE INDEX "PoolAnswer_userId_idx" ON "PoolAnswer"("userId");
CREATE UNIQUE INDEX "PoolVersion_askId_key" ON "PoolVersion"("askId");
CREATE INDEX "PoolVersion_studioUserId_fromPeriod_idx" ON "PoolVersion"("studioUserId", "fromPeriod");
CREATE INDEX "PlayerCounted_moneyInId_idx" ON "PlayerCounted"("moneyInId");
CREATE INDEX "PlayerCounted_creatorUserId_period_idx" ON "PlayerCounted"("creatorUserId", "period");
CREATE INDEX "PlayerCounted_studioUserId_period_idx" ON "PlayerCounted"("studioUserId", "period");

-- One payment given back, or one hold, makes one line of a kind for a player.
CREATE UNIQUE INDEX "CreatorLine_kind_refId_gameId_playerUserId_key" ON "CreatorLine"("kind", "refId", "gameId", "playerUserId");
CREATE INDEX "CreatorLine_gameId_playerUserId_idx" ON "CreatorLine"("gameId", "playerUserId");
CREATE INDEX "CreatorLine_period_idx" ON "CreatorLine"("period");
CREATE INDEX "CreatorLine_creatorUserId_period_idx" ON "CreatorLine"("creatorUserId", "period");
CREATE INDEX "CreatorLine_studioUserId_period_idx" ON "CreatorLine"("studioUserId", "period");
CREATE UNIQUE INDEX "CreatorStatement_creatorUserId_period_key" ON "CreatorStatement"("creatorUserId", "period");
CREATE INDEX "CreatorHold_studioUserId_idx" ON "CreatorHold"("studioUserId");
CREATE INDEX "CreatorHoldPlayer_gameId_playerUserId_idx" ON "CreatorHoldPlayer"("gameId", "playerUserId");
CREATE INDEX "CreatorQuestion_userId_askedAt_idx" ON "CreatorQuestion"("userId", "askedAt");
CREATE INDEX "CreatorQuestion_waiting_idx" ON "CreatorQuestion"("askedAt") WHERE "answeredAt" IS NULL;

-- `Game` before `User`, as deleting an account writes to them.
ALTER TABLE "PlayerBrought" ADD CONSTRAINT "PlayerBrought_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerBrought" ADD CONSTRAINT "PlayerBrought_playerUserId_fkey" FOREIGN KEY ("playerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PoolAsk" ADD CONSTRAINT "PoolAsk_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PoolAnswer" ADD CONSTRAINT "PoolAnswer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PoolVersion" ADD CONSTRAINT "PoolVersion_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_playerUserId_fkey" FOREIGN KEY ("playerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorLine" ADD CONSTRAINT "CreatorLine_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorLine" ADD CONSTRAINT "CreatorLine_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorStatement" ADD CONSTRAINT "CreatorStatement_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorHold" ADD CONSTRAINT "CreatorHold_studioUserId_fkey" FOREIGN KEY ("studioUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorQuestion" ADD CONSTRAINT "CreatorQuestion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_period_fkey" FOREIGN KEY ("period") REFERENCES "LedgerPeriod"("period") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorLine" ADD CONSTRAINT "CreatorLine_period_fkey" FOREIGN KEY ("period") REFERENCES "LedgerPeriod"("period") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorStatement" ADD CONSTRAINT "CreatorStatement_period_fkey" FOREIGN KEY ("period") REFERENCES "LedgerPeriod"("period") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_moneyInId_fkey" FOREIGN KEY ("moneyInId") REFERENCES "MoneyIn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorHold" ADD CONSTRAINT "CreatorHold_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PoolAnswer" ADD CONSTRAINT "PoolAnswer_askId_fkey" FOREIGN KEY ("askId") REFERENCES "PoolAsk"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PoolVersion" ADD CONSTRAINT "PoolVersion_askId_fkey" FOREIGN KEY ("askId") REFERENCES "PoolAsk"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorLine" ADD CONSTRAINT "CreatorLine_gameId_playerUserId_fkey" FOREIGN KEY ("gameId", "playerUserId") REFERENCES "PlayerCounted"("gameId", "playerUserId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorHoldPlayer" ADD CONSTRAINT "CreatorHoldPlayer_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "CreatorHold"("holdId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorHoldPlayer" ADD CONSTRAINT "CreatorHoldPlayer_gameId_playerUserId_fkey" FOREIGN KEY ("gameId", "playerUserId") REFERENCES "PlayerCounted"("gameId", "playerUserId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreatorQuestion" ADD CONSTRAINT "CreatorQuestion_statementId_fkey" FOREIGN KEY ("statementId") REFERENCES "CreatorStatement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The percents that are drawn, and no others. 0 is off, and still says how it would be split.
ALTER TABLE "PoolAsk" ADD CONSTRAINT "PoolAsk_deal_check"
    CHECK ("percent" IN (0, 5, 10, 15, 20) AND "clips" IN (30, 50, 70));

ALTER TABLE "PoolAsk" ADD CONSTRAINT "PoolAsk_ended_check"
    CHECK (("state" = 'open') = ("endedAt" IS NULL));

ALTER TABLE "PoolAnswer" ADD CONSTRAINT "PoolAnswer_answered_check"
    CHECK (("answer" IS NULL) = ("answeredAt" IS NULL));

ALTER TABLE "PoolVersion" ADD CONSTRAINT "PoolVersion_deal_check"
    CHECK ("percent" IN (0, 5, 10, 15, 20) AND "clips" IN (30, 50, 70));

-- A month that has begun, by Ruken's own calendar, never changes.
ALTER TABLE "PoolVersion" ADD CONSTRAINT "PoolVersion_fromPeriod_check"
    CHECK ("fromPeriod" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND "fromPeriod" > to_char("at" AT TIME ZONE 'America/Chicago', 'YYYY-MM'));

-- Nobody is paid for bringing themselves, and no maker for players of their own game.
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_people_check"
    CHECK ("creatorUserId" <> "playerUserId" AND "creatorUserId" <> "studioUserId" AND "playerUserId" <> "studioUserId");

-- What kind of post it was. Text, so another kind needs no migration.
ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_kind_check"
    CHECK ("kind" ~ '^[a-z][a-z_]{1,31}$');

ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_cents_check"
    CHECK ("cents" >= 0);

ALTER TABLE "PlayerCounted" ADD CONSTRAINT "PlayerCounted_rules_check"
    CHECK ("rules" >= 1);

ALTER TABLE "CreatorLine" ADD CONSTRAINT "CreatorLine_cents_check"
    CHECK ("cents" > 0);

ALTER TABLE "CreatorHoldPlayer" ADD CONSTRAINT "CreatorHoldPlayer_cents_check"
    CHECK ("cents" >= 0);

ALTER TABLE "CreatorQuestion" ADD CONSTRAINT "CreatorQuestion_words_check"
    CHECK (char_length("lineKey") BETWEEN 1 AND 100 AND char_length("says") BETWEEN 1 AND 500 AND char_length("answer") BETWEEN 1 AND 1000);

ALTER TABLE "CreatorQuestion" ADD CONSTRAINT "CreatorQuestion_answered_check"
    CHECK (num_nulls("answer", "answeredById", "answeredAt") IN (0, 3));

-- The books: added, and never changed or deleted.
CREATE TRIGGER "PoolVersion_append_only" BEFORE UPDATE OR DELETE ON "PoolVersion"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('PoolVersion');

CREATE TRIGGER "PoolVersion_append_only_truncate" BEFORE TRUNCATE ON "PoolVersion"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PoolVersion');

CREATE TRIGGER "PlayerCounted_append_only" BEFORE UPDATE OR DELETE ON "PlayerCounted"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('PlayerCounted');

CREATE TRIGGER "PlayerCounted_append_only_truncate" BEFORE TRUNCATE ON "PlayerCounted"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PlayerCounted');

CREATE TRIGGER "CreatorLine_append_only" BEFORE UPDATE OR DELETE ON "CreatorLine"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('CreatorLine');

CREATE TRIGGER "CreatorLine_append_only_truncate" BEFORE TRUNCATE ON "CreatorLine"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorLine');

CREATE TRIGGER "CreatorStatement_append_only" BEFORE UPDATE OR DELETE ON "CreatorStatement"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('CreatorStatement');

CREATE TRIGGER "CreatorStatement_append_only_truncate" BEFORE TRUNCATE ON "CreatorStatement"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorStatement');

CREATE TRIGGER "CreatorHold_append_only" BEFORE UPDATE OR DELETE ON "CreatorHold"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('CreatorHold');

CREATE TRIGGER "CreatorHold_append_only_truncate" BEFORE TRUNCATE ON "CreatorHold"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorHold');

CREATE TRIGGER "CreatorHoldPlayer_append_only" BEFORE UPDATE OR DELETE ON "CreatorHoldPlayer"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('CreatorHoldPlayer');

CREATE TRIGGER "CreatorHoldPlayer_append_only_truncate" BEFORE TRUNCATE ON "CreatorHoldPlayer"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('CreatorHoldPlayer');

-- A month that is final has paid its creators, so nothing more is counted, taken back or written into it.
-- Check each distinct month in this insert once. Missing months are rejected by the foreign key.
CREATE FUNCTION "PlayerCounted_open_period"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    closed_period text;
BEGIN
    SELECT l."period" INTO closed_period
        FROM (SELECT DISTINCT "period" FROM inserted) batch
        JOIN "LedgerPeriod" l USING ("period")
        WHERE l."state" = 'final' LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'period % is final and takes no new entries', closed_period
            USING ERRCODE = 'restrict_violation';
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER "PlayerCounted_open_period" AFTER INSERT ON "PlayerCounted"
    REFERENCING NEW TABLE AS inserted
    FOR EACH STATEMENT EXECUTE FUNCTION "PlayerCounted_open_period"();

CREATE TRIGGER "CreatorLine_open_period" BEFORE INSERT ON "CreatorLine"
    FOR EACH ROW EXECUTE FUNCTION reject_entry_into_final_period();

CREATE TRIGGER "CreatorStatement_open_period" BEFORE INSERT ON "CreatorStatement"
    FOR EACH ROW EXECUTE FUNCTION reject_entry_into_final_period();

-- The first post someone came from stays theirs. The row goes with either account, or once it is too old to count.
CREATE TRIGGER "PlayerBrought_append_only" BEFORE UPDATE ON "PlayerBrought"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('PlayerBrought');

-- A question ends once, and what it asks never changes: another percent is another question.
CREATE TRIGGER "PoolAsk_forward_only" BEFORE UPDATE OR DELETE ON "PoolAsk"
    FOR EACH ROW EXECUTE FUNCTION guard_forward_only('PoolAsk', 'open>agreed open>taken_back', 'endedAt');

CREATE TRIGGER "PoolAsk_forward_only_truncate" BEFORE TRUNCATE ON "PoolAsk"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PoolAsk');

-- People are asked, answer and change their answer while the question is open, and nobody asked can be taken out of it: the others' yeses
-- would then agree without them. Once all have agreed, the answers are why the pool runs, so they stay. In one that was taken back they can
-- only go. It takes the question's lock, so an answer and its end come one after the other.
CREATE FUNCTION "PoolAnswer_open"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    ask_id text;
    now_is "PoolAskState";
BEGIN
    IF TG_OP = 'DELETE' THEN
        ask_id := OLD."askId";
    ELSE
        ask_id := NEW."askId";
    END IF;
    SELECT "state" INTO now_is FROM "PoolAsk" WHERE "id" = ask_id FOR NO KEY UPDATE;
    IF now_is <> (CASE TG_OP WHEN 'DELETE' THEN 'taken_back' ELSE 'open' END)::"PoolAskState" THEN
        RAISE EXCEPTION 'pool question % is %, and takes no % of an answer', ask_id, now_is, TG_OP
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF (NEW."askId", NEW."userId") IS DISTINCT FROM (OLD."askId", OLD."userId") THEN
            RAISE EXCEPTION 'pool question %: only an answer and its time may change', ask_id
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "PoolAnswer_open" BEFORE INSERT ON "PoolAnswer"
    FOR EACH ROW EXECUTE FUNCTION "PoolAnswer_open"();

CREATE TRIGGER "PoolAnswer_open_change" BEFORE UPDATE OR DELETE ON "PoolAnswer"
    FOR EACH ROW EXECUTE FUNCTION "PoolAnswer_open"();

CREATE TRIGGER "PoolAnswer_open_truncate" BEFORE TRUNCATE ON "PoolAnswer"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('PoolAnswer');

-- A pool runs because everyone who was asked said yes to exactly that. It is checked at COMMIT, so the version and the end of its question
-- can be written in either order.
CREATE FUNCTION "PoolVersion_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    asked integer;
    agreed integer;
BEGIN
    IF NOT EXISTS (SELECT FROM "PoolAsk" WHERE "id" = NEW."askId" AND "state" = 'agreed' AND "studioUserId" = NEW."studioUserId"
        AND "percent" = NEW."percent" AND "clips" = NEW."clips") THEN
        RAISE EXCEPTION 'pool version % is not what question % agreed to', NEW."id", NEW."askId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    SELECT count(*), count(*) FILTER (WHERE "answer" = 'yes') INTO asked, agreed FROM "PoolAnswer" WHERE "askId" = NEW."askId";
    IF asked = 0 OR agreed <> asked THEN
        RAISE EXCEPTION 'pool version %: % of % said yes', NEW."id", agreed, asked
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "PoolVersion_whole" AFTER INSERT ON "PoolVersion"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "PoolVersion_whole"();

-- The other way round: a question that says it was agreed to has its version, or people would read "agreed" while no pool runs, and their
-- answers could never change again. With the check above, every answer to it is a yes.
CREATE FUNCTION "PoolAsk_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT FROM "PoolVersion" WHERE "askId" = NEW."id") THEN
        RAISE EXCEPTION 'pool question % is agreed and has no version', NEW."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "PoolAsk_whole" AFTER INSERT OR UPDATE ON "PoolAsk"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW WHEN (NEW."state" = 'agreed') EXECUTE FUNCTION "PoolAsk_whole"();

-- A player is counted by a membership payment of their own. By another's, that person's refund would take the creator's pay off, theirs
-- never would, and the limits on one payment would be used up on the wrong one.
CREATE FUNCTION "PlayerCounted_fits"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    invalid_payment text;
BEGIN
    SELECT player."moneyInId" INTO invalid_payment
        FROM inserted player
        WHERE NOT EXISTS (
            SELECT FROM "MoneyIn" paid JOIN "MembershipCharge" charge ON charge."id" = paid."sourceId"
            WHERE paid."id" = player."moneyInId" AND paid."kind" = 'membership' AND charge."userId" = player."playerUserId"
        );
    IF FOUND THEN
        RAISE EXCEPTION 'payment % is not a membership payment of the player who is counted by it', invalid_payment
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE TRIGGER "PlayerCounted_fits" AFTER INSERT ON "PlayerCounted"
    REFERENCING NEW TABLE AS inserted
    FOR EACH STATEMENT EXECUTE FUNCTION "PlayerCounted_fits"();

-- A line is about the creator and the studio its player was counted for, and names what it comes from. One that takes the player off names a
-- refund or a dispute of the payment they were counted by, one that puts them back a dispute that was turned round, and a fake one a hold
-- that has the player and was found fake. What was taken from the creator, with the fake money that went elsewhere, is never below zero and
-- never more than the player brought. It takes the player's lock, so two lines come one after the other and the second counts the first.
CREATE FUNCTION "CreatorLine_fits"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    counted "PlayerCounted";
    part integer;
    taken bigint;
    elsewhere bigint;
    of_hold bigint;
BEGIN
    SELECT * INTO counted FROM "PlayerCounted" WHERE "gameId" = NEW."gameId" AND "playerUserId" = NEW."playerUserId" FOR NO KEY UPDATE;
    IF (counted."creatorUserId", counted."studioUserId") IS DISTINCT FROM (NEW."creatorUserId", NEW."studioUserId") THEN
        RAISE EXCEPTION 'creator line %: the player was not counted for this creator and studio', NEW."id"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    SELECT coalesce(sum(CASE "kind" WHEN 'player_back' THEN "cents" WHEN 'player_again' THEN -"cents" END), 0),
        coalesce(sum("cents") FILTER (WHERE "kind" IN ('fake', 'fake_pool')), 0),
        coalesce(sum("cents") FILTER (WHERE "kind" IN ('fake', 'fake_pool') AND "refId" = NEW."refId"), 0)
        INTO taken, elsewhere, of_hold
        FROM "CreatorLine" WHERE "gameId" = NEW."gameId" AND "playerUserId" = NEW."playerUserId";
    IF NEW."kind" IN ('fake', 'fake_pool') THEN
        SELECT player."cents" INTO part FROM "CreatorHoldPlayer" player JOIN "MoneyHold" held ON held."id" = player."holdId" AND held."state" = 'fake'
            WHERE player."holdId" = NEW."refId" AND player."gameId" = NEW."gameId" AND player."playerUserId" = NEW."playerUserId";
        IF of_hold + NEW."cents" > coalesce(part, 0) THEN
            RAISE EXCEPTION 'creator line %: hold % found % of this player fake', NEW."id", NEW."refId", coalesce(part, 0)
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        elsewhere := elsewhere + NEW."cents";
    ELSE
        IF NOT EXISTS (SELECT FROM "MoneyBack" WHERE "id" = NEW."refId" AND "moneyInId" = counted."moneyInId"
            AND ("kind" = 'reversed') = (NEW."kind" = 'player_again')) THEN
            RAISE EXCEPTION 'creator line %: % is no % of the payment this player was counted by', NEW."id", NEW."refId", NEW."kind"
                USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
        END IF;
        taken := taken + CASE NEW."kind" WHEN 'player_back' THEN NEW."cents" ELSE -NEW."cents" END;
    END IF;
    IF taken < 0 OR taken + elsewhere > counted."cents" THEN
        RAISE EXCEPTION 'creator line %: the player brought %, and % would be taken and % be elsewhere', NEW."id", counted."cents", taken, elsewhere
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorLine_fits" BEFORE INSERT ON "CreatorLine"
    FOR EACH ROW EXECUTE FUNCTION "CreatorLine_fits"();

-- A player in a hold was counted for that creator, at that studio, in that month. They are in one open hold at most, and what holds found
-- fake is never more than they brought. It takes the player's lock, as a line does.
CREATE FUNCTION "CreatorHoldPlayer_fits"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    counted integer;
    found_fake bigint;
BEGIN
    SELECT player."cents" INTO counted FROM "PlayerCounted" player
        JOIN "MoneyHold" held ON held."studioUserId" = player."creatorUserId" AND held."period" = player."period"
        JOIN "CreatorHold" pay ON pay."holdId" = held."id" AND pay."studioUserId" = player."studioUserId"
        WHERE held."id" = NEW."holdId" AND held."state" = 'held'
            AND player."gameId" = NEW."gameId" AND player."playerUserId" = NEW."playerUserId"
        FOR NO KEY UPDATE OF player;
    IF counted IS NULL THEN
        RAISE EXCEPTION 'hold % is not open for this player', NEW."holdId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    IF EXISTS (SELECT FROM "CreatorHoldPlayer" part JOIN "MoneyHold" held ON held."id" = part."holdId" AND held."state" = 'held'
        WHERE part."gameId" = NEW."gameId" AND part."playerUserId" = NEW."playerUserId" AND part."holdId" <> NEW."holdId") THEN
        RAISE EXCEPTION 'hold %: another open hold has this player', NEW."holdId"
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    SELECT coalesce(sum(part."cents"), 0) INTO found_fake
        FROM "CreatorHoldPlayer" part JOIN "MoneyHold" held ON held."id" = part."holdId" AND held."state" = 'fake'
        WHERE part."gameId" = NEW."gameId" AND part."playerUserId" = NEW."playerUserId";
    IF found_fake + NEW."cents" > counted THEN
        RAISE EXCEPTION 'hold %: the player brought %, and % of it was fake already', NEW."holdId", counted, found_fake
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "CreatorHoldPlayer_fits" BEFORE INSERT ON "CreatorHoldPlayer"
    FOR EACH ROW EXECUTE FUNCTION "CreatorHoldPlayer_fits"();

-- A hold on creator pay is one creator's, names no game, isn't about their own studio, and is what its players add up to. It is checked at
-- COMMIT, once the hold, its part and its players are all there.
CREATE FUNCTION "CreatorHold_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    total bigint;
BEGIN
    SELECT coalesce(sum("cents"), 0) INTO total FROM "CreatorHoldPlayer" WHERE "holdId" = NEW."holdId";
    IF NOT EXISTS (SELECT FROM "MoneyHold" held JOIN "CreatorHold" pay ON pay."holdId" = held."id"
        WHERE held."id" = NEW."holdId" AND held."gameId" IS NULL AND held."studioUserId" <> pay."studioUserId" AND held."cents" = total
            AND held."studioUserId" = ALL (SELECT "userId" FROM "MoneyHoldPart" WHERE "holdId" = held."id")) THEN
        RAISE EXCEPTION 'hold % is not one creator''s pay from another studio, or is not the % of its players', NEW."holdId", total
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "CreatorHold_whole" AFTER INSERT ON "CreatorHold"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "CreatorHold_whole"();

CREATE CONSTRAINT TRIGGER "CreatorHoldPlayer_whole" AFTER INSERT ON "CreatorHoldPlayer"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "CreatorHold_whole"();

-- A question gets one answer, once, and nothing else about it changes. It goes with the account that asked.
CREATE TRIGGER "CreatorQuestion_answered" BEFORE UPDATE ON "CreatorQuestion"
    FOR EACH ROW WHEN (OLD."answeredAt" IS NOT NULL OR (NEW."id", NEW."statementId", NEW."lineKey", NEW."userId", NEW."says", NEW."askedAt")
        IS DISTINCT FROM (OLD."id", OLD."statementId", OLD."lineKey", OLD."userId", OLD."says", OLD."askedAt"))
    EXECUTE FUNCTION reject_append_only_change('CreatorQuestion');

COMMIT;
