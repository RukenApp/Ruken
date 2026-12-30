// The clips that still need their sizes made.
import { type Clock, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import type { LadderRepository } from "../ladders.ts";
import { publicIdOf } from "./rows.ts";

export function ladderRepository(clock: Clock = systemClock, db = prisma()) {
  return {
    async unrecorded(gameId?: string) {
      const query = { where: { gameId, encodedAt: null }, select: { key: true } };
      return [...(await db.gameHeldClip.findMany(query)), ...(await db.gameClip.findMany(query))];
    },
    async updateGameClip(key, facts) {
      const where = { key, encodedAt: null };
      const data = { ...facts, encodedAt: new Date(clock.epochMs()) };
      // Promotion moves a key from held to public. Look in that order even if approval races the job.
      if (!(await db.gameHeldClip.updateMany({ where, data })).count) await db.gameClip.updateMany({ where, data });
    },
    /** Those of these clips that are in a game by an adult. */
    async byAdults(keys: string[]) {
      const games = await db.game.findMany({
        where: { publicId: { in: keys.map(publicIdOf) } },
        select: { publicId: true, maker: { select: { adultOn: true } } },
      });
      const adults = games.flatMap(({ publicId, maker }) => (isAdultOn(maker.adultOn, clock) ? publicId : []));
      return keys.filter(key => adults.includes(publicIdOf(key)));
    },
  } satisfies LadderRepository & {
    unrecorded(gameId?: string): Promise<{ key: string }[]>;
    byAdults(keys: string[]): Promise<string[]>;
  };
}
