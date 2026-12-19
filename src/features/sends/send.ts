import { validHandle } from "../accounts/accounts.ts";
import { slugProblem } from "../games/games.ts";
import type { Send } from "./ports.ts";

export function readSend(fields: Record<string, unknown>): Send | 404 | null {
  const { game, to } = fields;
  if (Object.keys(fields).length !== 2 || typeof game !== "string" || !Array.isArray(to) ||
    !to.length || to.length > 50 || !to.every(handle => typeof handle === "string")) return null;
  if (slugProblem(game) || !to.every(validHandle)) return 404;
  return { game, to: [...new Set(to)] };
}
