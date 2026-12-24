BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "MoneyHoldAccount" (
    "holdId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cents" INTEGER NOT NULL,

    CONSTRAINT "MoneyHoldAccount_pkey" PRIMARY KEY ("holdId", "userId")
);

ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_holdId_fkey" FOREIGN KEY ("holdId") REFERENCES "MoneyHold"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- One that brought less than a cent has 0, and is still named.
ALTER TABLE "MoneyHoldAccount" ADD CONSTRAINT "MoneyHoldAccount_cents_check"
    CHECK ("cents" >= 0);

CREATE TRIGGER "MoneyHoldAccount_append_only" BEFORE UPDATE OR DELETE ON "MoneyHoldAccount"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('MoneyHoldAccount');

CREATE TRIGGER "MoneyHoldAccount_append_only_truncate" BEFORE TRUNCATE ON "MoneyHoldAccount"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_append_only_change('MoneyHoldAccount');

-- A hold names no account, or its accounts add up to it. They go in one row at a time, so this waits for COMMIT.
CREATE FUNCTION "MoneyHoldAccount_whole"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    held bigint;
    total bigint;
BEGIN
    SELECT "cents" INTO held FROM "MoneyHold" WHERE "id" = NEW."holdId";
    SELECT sum("cents") INTO total FROM "MoneyHoldAccount" WHERE "holdId" = NEW."holdId";
    IF total <> held THEN
        RAISE EXCEPTION 'hold % is for %, and its accounts add up to %', NEW."holdId", held, total
            USING ERRCODE = 'check_violation', CONSTRAINT = TG_NAME;
    END IF;
    RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "MoneyHoldAccount_whole" AFTER INSERT ON "MoneyHoldAccount"
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION "MoneyHoldAccount_whole"();

COMMIT;
