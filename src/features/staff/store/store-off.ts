import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { whoseGame } from "../../checks/checks.ts";
import { appendRecord, blot, namesOf } from "../../record/record.ts";

// One game's store, turned off by staff. `GameStoreOff` holds a row while it is off, and every read and purchase asks for it.

/** How many extras a game has in or out of its store, and who turned the store off, when and why. */
export async function storeNow(slug: string) {
  const game = await prisma().game.findUnique({ where: { slug }, select: { storeOff: true, _count: { select: { extras: true } } } }), row = game?.storeOff;
  return { extras: game?._count.extras ?? 0, off: row ? { at: row.at.toISOString(), why: row.why, by: (await namesOf([row.byId]))(row.byId) } : null };
}

/** One press on it, with its line. `missing` is also someone whose own game it is, or who reported it. */
export const turnStore = (by: Decider, slug: string, off: boolean, why = "") => prisma().$transaction(async tx => {
  const [game] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Game" WHERE slug = ${slug} FOR UPDATE`;
  const press = game && await decided(tx, by, (await whoseGame(tx, { id: game.id })).down);
  if (!press) return "missing" as const;
  const where = { gameId: game.id }, at = new Date(systemClock.epochMs());
  if (!!await tx.gameStoreOff.findUnique({ where }) === off) return "changed" as const;
  if (off) await tx.gameStoreOff.create({ data: { ...where, why: blot(why, at), byId: press.actorId, at } });
  else await tx.gameStoreOff.delete({ where });
  await appendRecord(tx, { actor: "person", ...press, at, action: off ? "game.store_off" : "game.store_on", room: "games", subjectKind: "game", subjectId: game.id,
    ...off && { why } });
  return null;
});
