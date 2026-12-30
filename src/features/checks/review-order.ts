import { pickMakerWords } from "../../lib/words/maker/index.ts";
import type { Call } from "./ports.ts";
import { GAME_PARTS, SOMETHING_ELSE, type Fix } from "./send-back.ts";

export type ReviewOrder = { do: "list" } | { do: "reports" } | { do: "look"; game: string } | (Call & { game: string });
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function readReviewOrder(body: unknown): ReviewOrder | { problem: string } {
  const words = pickMakerWords("en").checks;
  if (!record(body)) return { problem: words.action };
  const { do: action, game, parts } = body;
  if (action === "list" || action === "reports") return { do: action };
  if (action !== "look" && action !== "accept" && action !== "send-back" && action !== "take-down")
    return { problem: words.action };
  if (typeof game !== "string" || !game.trim() || game.includes("\0")) return { problem: words.game };
  const seen = typeof body.seen === "string" ? body.seen : undefined;
  if (action === "look") return { do: action, game };
  if (action === "accept") return { do: action, game, seen };
  if (action === "take-down") {
    const reason = body.reason ?? body.words;
    return typeof reason === "string" ? { do: action, game, reason, seen } : { problem: words.missingNote };
  }
  if (!Array.isArray(parts) || !parts.length) return { problem: words.wrong };
  const fixes: Fix[] = [];
  for (const item of parts as unknown[]) {
    if (!record(item) || typeof item.part !== "string" || typeof item.words !== "string")
      return { problem: words.wrong };
    const part = GAME_PARTS.find(part => part === item.part);
    if (!part) return { problem: words.unknown(GAME_PARTS) };
    fixes.push({ part, reason: SOMETHING_ELSE, note: item.words });
  }
  return { do: action, game, parts: fixes, seen };
}
