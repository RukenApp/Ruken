import type { Game } from "./ports.ts";

export function eligible(game: Pick<Game, "releasedAt" | "state">, now: Date, opensAt: Date | null) {
  return game.state === "live" && (opensAt === null || now < opensAt || !!game.releasedAt && game.releasedAt > now);
}
