import { validHandle } from "../accounts/accounts.ts";
import { slugProblem } from "../games/games.ts";
import type { Send } from "./ports.ts";

function handles(to: unknown): to is string[] {
  return Array.isArray(to) && to.length > 0 && to.length <= 50 && to.every(handle => typeof handle === "string");
}

export function readTalkSend(fields: Record<string, unknown>) {
  const { to } = fields;
  if (Object.keys(fields).length !== 1 || !handles(to) || !to.every(validHandle) || new Set(to).size !== to.length)
    return null;
  return { to };
}

export function readSend(fields: Record<string, unknown>): Send | 404 | null {
  const { game, to } = fields;
  if (Object.keys(fields).length !== 2 || typeof game !== "string" || !handles(to)) return null;
  if (slugProblem(game) || !to.every(validHandle)) return 404;
  return { game, to: [...new Set(to)] };
}
