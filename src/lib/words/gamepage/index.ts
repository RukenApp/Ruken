import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { GamePageWords } from "./shape.ts";

export type { GamePageWords };

export function pickGamePageWords(wanted: Wanted = []): GamePageWords {
  return wordsIn("gamepage", en, wanted);
}
