-- The link a maker tries a game with before it is checked. One new table.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "TryLink" (
    "gameId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "TryLink_pkey" PRIMARY KEY ("gameId")
);

CREATE UNIQUE INDEX "TryLink_token_key" ON "TryLink"("token");

ALTER TABLE "TryLink" ADD CONSTRAINT "TryLink_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma can't say this one. Ten letters and digits that are easy to type.
ALTER TABLE "TryLink" ADD CONSTRAINT "TryLink_token_check" CHECK ("token" ~ '^[a-z2-7]{10}$');

COMMIT;
