import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { KindWords } from "./shape.ts";

export type { KindWords };

export function pickKindWords(wanted: Wanted = []): KindWords {
  return wordsIn("kinds", en, wanted);
}
