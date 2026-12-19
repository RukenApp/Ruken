import type { QuestionId } from "../features/games/games.browser.ts";

// Kit loads every matcher on the feed. Keep the games library off that path.
export function match(value: string): value is QuestionId {
  return /^(name|line|files|clips|about|kind|facts|whats-in|when)$/.test(value);
}
