import type { Game } from "./ports.ts";

/**
 * Whether a game can be playtested now. Its playtest is over the moment it comes out, and what its playtesters saved stays theirs. A game
 * with no day of its own comes out when Ruken opens. `untilSql` in repository.ts says the same.
 */
export function eligible(game: Pick<Game, "releasedAt" | "state">, now: Date, opensAt: Date | null) {
  return game.state === "live" && (game.releasedAt ? game.releasedAt > now : opensAt === null || now < opensAt);
}
