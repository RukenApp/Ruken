-- Which notices a person asked to be texted, and where they said STOP. Two new tables, and nothing older changes.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TYPE "NoticeTextKind" AS ENUM ('playtest', 'answer', 'extra', 'wishlist');

CREATE TYPE "TextChoiceBy" AS ENUM ('settings', 'stop');

CREATE TABLE "TextChoice" (
    "id" BIGSERIAL NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "NoticeTextKind" NOT NULL,
    "yes" BOOLEAN NOT NULL,
    "by" "TextChoiceBy" NOT NULL,
    "words" TEXT,
    "zone" TEXT,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TextChoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TextStop" (
    "userId" TEXT NOT NULL,
    "line" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TextStop_pkey" PRIMARY KEY ("userId", "line")
);

CREATE INDEX "TextChoice_userId_kind_id_idx" ON "TextChoice"("userId", "kind", "id" DESC);

ALTER TABLE "TextChoice" ADD CONSTRAINT "TextChoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TextStop" ADD CONSTRAINT "TextStop_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TextChoice" ADD CONSTRAINT "TextChoice_words_check" CHECK (
    "yes" = ("words" IS NOT NULL) AND "yes" = ("zone" IS NOT NULL) AND NOT ("yes" AND "by" = 'stop'));

ALTER TABLE "TextStop" ADD CONSTRAINT "TextStop_line_check" CHECK ("line" IN ('account', 'news'));

-- A row is never changed. It goes only with its account.
CREATE TRIGGER "TextChoice_never_changes" BEFORE UPDATE ON "TextChoice"
    FOR EACH ROW EXECUTE FUNCTION reject_append_only_change('TextChoice');

COMMIT;
