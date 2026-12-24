BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "MoneyHoldCover" (
    "holdId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "restOfId" TEXT,

    CONSTRAINT "MoneyHoldCover_pkey" PRIMARY KEY ("holdId")
);

CREATE TABLE "MoneyHoldAccount" (
    "holdId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,
    "seconds" INTEGER NOT NULL,

    CONSTRAINT "MoneyHoldAccount_pkey" PRIMARY KEY ("holdId", "userId")
);

CREATE UNIQUE INDEX "MoneyHoldCover_restOfId_key" ON "MoneyHoldCover"("restOfId");

ALTER TABLE "MoneyHoldCover" ADD CONSTRAINT "MoneyHoldCover_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldCover" ADD CONSTRAINT "MoneyHoldCover_restOfId_fkey" FOREIGN KEY ("restOfId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldCover" ADD CONSTRAINT "MoneyHoldCover_cents_check"
    CHECK ("cents" > 0);

-- One that brought less than a cent has 0, and is still named.
ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_cents_check"
    CHECK ("cents" >= 0);

ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_seconds_check"
    CHECK ("seconds" >= 0);

CREATE TRIGGER "MoneyHoldCover_append_only" BEFORE UPDATE OR DELETE ON "MoneyHoldCover"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyHoldCover');

CREATE TRIGGER "MoneyHoldCover_append_only_truncate" BEFORE TRUNCATE ON "MoneyHoldCover"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyHoldCover');

CREATE TRIGGER "MoneyHoldAccount_append_only" BEFORE UPDATE OR DELETE ON "MoneyHoldAccount"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyHoldAccount');

CREATE TRIGGER "MoneyHoldAccount_append_only_truncate" BEFORE TRUNCATE ON "MoneyHoldAccount"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyHoldAccount');

-- A hold names no account, or its accounts add up to what it covers. They go in one row at a time, so this waits for COMMIT.
CREATE FUNCTION "MoneyHoldAccount_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    covered bigint;
    total bigint;
BEGIN
    SELECT "cents" INTO covered FROM "MoneyHoldCover" WHERE "holdId" = NEW."holdId";
    SELECT sum("cents") INTO total FROM "MoneyHoldAccount" WHERE "holdId" = NEW."holdId";
    IF total IS DISTINCT FROM covered THEN
        RAISE EXCEPTION 'hold % covers %, and its accounts add up to %', NEW."holdId", covered, total
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "MoneyHoldAccount_whole" AFTER INSERT ON "MoneyHoldAccount"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "MoneyHoldAccount_whole"();

COMMIT;
