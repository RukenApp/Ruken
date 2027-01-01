-- Using Ruken as a studio: which studio each sign-in uses, and who on its team did what as it. The Worker before it knows neither, and goes on.
-- Undoing it is a second migration, not a revert: tests/scripts/rollback/shared_studios.sql.
-- The previews' database had it before it was renamed. It is all in place or not at all, so there it does nothing.
BEGIN;

SET LOCAL lock_timeout = '5s';

DO $once$
BEGIN
  IF to_regclass('"StudioAct"') IS NOT NULL THEN
    RETURN;
  END IF;

  -- AlterTable
  ALTER TABLE "Session" ADD COLUMN     "usingId" TEXT;

  -- CreateEnum
  CREATE TYPE "StudioActKind" AS ENUM ('follow', 'like', 'save');

  -- CreateTable
  CREATE TABLE "StudioAct" (
      "id" SERIAL NOT NULL,
      "studioId" TEXT NOT NULL,
      "byId" TEXT,
      "what" "StudioActKind" NOT NULL,
      "on" BOOLEAN NOT NULL,
      "makerId" TEXT,
      "gameId" TEXT,
      "at" TIMESTAMPTZ NOT NULL,

      CONSTRAINT "StudioAct_pkey" PRIMARY KEY ("id")
  );

  -- CreateIndex
  CREATE INDEX "Session_usingId_idx" ON "Session"("usingId");

  -- CreateIndex
  CREATE INDEX "StudioAct_studioId_at_idx" ON "StudioAct"("studioId", "at");

  -- CreateIndex
  CREATE INDEX "StudioAct_byId_idx" ON "StudioAct"("byId");

  -- CreateIndex
  CREATE INDEX "StudioAct_makerId_idx" ON "StudioAct"("makerId");

  -- CreateIndex
  CREATE INDEX "StudioAct_gameId_idx" ON "StudioAct"("gameId");

  -- CreateIndex
  CREATE INDEX "StudioAct_at_idx" ON "StudioAct"("at");

  -- AddForeignKey
  ALTER TABLE "Session" ADD CONSTRAINT "Session_usingId_fkey" FOREIGN KEY ("usingId") REFERENCES "Studio"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

  -- AddForeignKey
  ALTER TABLE "StudioAct" ADD CONSTRAINT "StudioAct_studioId_fkey" FOREIGN KEY ("studioId") REFERENCES "Studio"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

  -- AddForeignKey
  ALTER TABLE "StudioAct" ADD CONSTRAINT "StudioAct_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

  -- AddForeignKey
  ALTER TABLE "StudioAct" ADD CONSTRAINT "StudioAct_makerId_fkey" FOREIGN KEY ("makerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

  -- AddForeignKey
  ALTER TABLE "StudioAct" ADD CONSTRAINT "StudioAct_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

  -- What was followed is a maker or a game. What was liked or saved is a game.
  ALTER TABLE "StudioAct" ADD CONSTRAINT "StudioAct_about_check" CHECK (("makerId" IS NULL) <> ("gameId" IS NULL) AND ("what" = 'follow' OR "makerId" IS NULL));
END
$once$;

COMMIT;
