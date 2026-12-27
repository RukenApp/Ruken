import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { YouWords } from "./shape.ts";

export type { YouWords };

export function pickYouWords(wanted: Wanted = []): YouWords {
  return wordsIn("you", en, wanted);
}
