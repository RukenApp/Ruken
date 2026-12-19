import type { QuestionId } from "../features/games/games.browser.ts";

export function match(value: string): value is QuestionId {
  return /^(name|line|files|clips|about|kind|facts|whats-in|when)$/.test(value);
}
