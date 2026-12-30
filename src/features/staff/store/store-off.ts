import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { whoseGame } from "../../checks/checks.ts";
import { appendRecord, blot, namesOf } from "../../record/record.ts";

// One game's store, turned off by staff. `GameStoreOff` holds a row while it is off, and every read and purchase asks for it.

/** Who made a game, how many extras it has in or out of its store, and who turned the store off, when and why. */
export async function storeNow(slug: string) {
  const game = await prisma().game.findUnique({
      where: { slug },
      select: { storeOff: true, maker: { select: { name: true } }, _count: { select: { extras: true } } },
    }),
    row = game?.storeOff;
  return {
    maker: game?.maker.name ?? "",
    extras: game?._count.extras ?? 0,
    off: row ? { at: row.at.toISOString(), why: row.why, by: (await namesOf([row.byId]))(row.byId) } : null,
  };
}

/** Every game whose store is off, the newest first. */
export async function storesOffNow() {
  const rows = await prisma().gameStoreOff.findMany({
    orderBy: [{ at: "desc" }, { gameId: "asc" }],
    select: { at: true, byId: true, game: { select: { slug: true, name: true } } },
  });
  const nameOf = await namesOf(rows.map(({ byId }) => byId));
  return rows.map(({ at, byId, game }) => ({ ...game, by: nameOf(byId), at: at.toISOString() }));
}

/** A press on it. `at` is when it was turned off, as the page showed it, so an old page never lifts a newer stop. */
export type StoreTurn = { off: true; why: string } | { off: false; at: string };
/** Makes one press, with its line. `missing` is also someone whose own game it is, or who reported it. */
export const turnStore = (by: Decider, slug: string, turn: StoreTurn) =>
  prisma().$transaction(async tx => {
    const [game] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Game" WHERE slug = ${slug} FOR UPDATE`;
    const press = game && (await decided(tx, by, (await whoseGame(tx, { id: game.id })).down));
    if (!press) return "missing" as const;
    const where = { gameId: game.id },
      at = new Date(systemClock.epochMs()),
      now = await tx.gameStoreOff.findUnique({ where });
    if (turn.off ? now : now?.at.toISOString() !== turn.at) return "changed" as const;
    if (turn.off)
      await tx.gameStoreOff.create({ data: { ...where, why: blot(turn.why, at), byId: press.actorId, at } });
    else await tx.gameStoreOff.delete({ where });
    await appendRecord(tx, {
      actor: "person",
      ...press,
      at,
      action: turn.off ? "game.store_off" : "game.store_on",
      room: "games",
      subjectKind: "game",
      subjectId: game.id,
      ...(turn.off && { why: turn.why }),
    });
    return null;
  });
