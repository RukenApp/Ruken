import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";

// The switches of creators: a maker's for one game, and staff's for every new fan clip.

/** The staff switch that stops new fan clips and leaves what is up. No row means on. Unit A9 puts it on Set up. */
export const UPLOADS_SWITCH = "fan_clips";
/** The one that turns every stream off. Unit A12 puts it there. */
export const STREAMS_SWITCH = "live_streams";
export const uploadsStopped = async () => !!(await prisma().staffSwitch.findUnique({ where: { name: UPLOADS_SWITCH }, select: { off: true } }))?.off;

/** The staff switch that turns every stream off. No row means on. Unit A12 puts it on Set up. */
export const STREAMS_SWITCH = "live_streams";

/** Holds a game of this maker's, so two presses come one after the other. False when it isn't theirs. */
const holdGame = async (tx: Prisma.TransactionClient, makerId: string, gameId: string) =>
  (await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Game" WHERE "id" = ${gameId} AND "makerUserId" = ${makerId} FOR NO KEY UPDATE`).length > 0;

/** Turns the clips and streams of a maker's own game on or off. The last press wins, and pressing twice changes nothing. */
export const saveTaking = (makerId: string, gameId: string, on: boolean, now: Date) => prisma().$transaction(async tx => {
  if (!await holdGame(tx, makerId, gameId)) return false;
  if (on) await tx.fanClipsOff.deleteMany({ where: { gameId } });
  else await tx.fanClipsOff.createMany({ data: { gameId, at: now }, skipDuplicates: true });
  return true;
});
