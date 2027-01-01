import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { PayingWords } from "./shape.ts";

export type { PayingWords };

export function pickPayingWords(wanted: Wanted = []): PayingWords {
  return wordsIn("paying", en, wanted);
}
