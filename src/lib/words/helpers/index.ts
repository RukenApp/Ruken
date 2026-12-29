import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelperWords } from "./shape.ts";

export type { HelperWords };

export function pickHelperWords(wanted: Wanted = []): HelperWords {
  return wordsIn("helpers", en, wanted);
}
