-- One row for each game whose maker shows how many are playing. No row means off. It says nothing about a person, and nothing of who
-- pressed. The number is counted from the plays and beats that are there, by the indexes that are there.
BEGIN;

SET LOCAL lock_timeout = '5s';

CREATE TABLE "GamePulse" (
    "gameId" TEXT NOT NULL,
    "at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "GamePulse_pkey" PRIMARY KEY ("gameId")
);

ALTER TABLE "GamePulse" ADD CONSTRAINT "GamePulse_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
