import { prisma } from "../../lib/server/db.ts";
import type { PlayGame } from "../play/play.ts";
import type { Extra } from "./rows.ts";

/** A game with every extra a person at Ruken accepted for it. `owned` is about the one person asking. */
export interface Shelf extends PlayGame {
  /** Ruken has this game's store turned off. */
  storeOff: boolean;
  extras: Extra[];
}

/** One query, because the game page waits for it. It reads what was accepted, and no maker's draft. */
export async function shelfOf(slug: string, userId: string | null): Promise<Shelf | null> {
  const [shelf] = await prisma().$queryRaw<Shelf[]>`
    SELECT g.id, g."publicId", g.state::text AS state, g."releasedAt", g."livePullId", g."connectHosts",
      g."ageRating"::text AS "ageRating", g."freeToPlay", g."makerUserId",
      EXISTS (SELECT 1 FROM "GameStoreOff" o WHERE o."gameId" = g.id) AS "storeOff",
      coalesce((SELECT json_agg(json_build_object('id', e.id, 'code', e.code, 'kind', e.kind, 'name', e.name, 'says', e.says,
          'priceCents', e."priceCents", 'pictureKey', e."pictureKey", 'version', e.version, 'lastDay', e."lastDay", 'offAt', e."offAt",
          'owned', EXISTS (SELECT 1 FROM "ExtraPurchase" p WHERE p."extraId" = e.id AND p."userId" = ${userId}))
          ORDER BY e.position, e.id)
        FROM "GameExtra" e WHERE e."gameId" = g.id), '[]') AS extras
    FROM "Game" g WHERE g.slug = ${slug}`;
  return shelf ?? null;
}

/** Whether Ruken has this game's store turned off. Its maker is told in their Store room. */
export const storeIsOff = async (gameId: string) => await prisma().gameStoreOff.count({ where: { gameId } }) > 0;

/** The codes of this game's extras that a person owns, whether or not anyone can buy right now. */
export async function ownedCodes(userId: string, gameId: string): Promise<string[]> {
  const rows = await prisma().gameExtra.findMany({
    where: { gameId, extraPurchases: { some: { userId } } }, orderBy: [{ position: "asc" }, { id: "asc" }], select: { code: true },
  });
  return rows.map(row => row.code);
}
