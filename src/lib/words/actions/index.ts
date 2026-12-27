import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ActionWords } from "./shape.ts";

export type { ActionWords };

export function pickActionWords(wanted: Wanted = []): ActionWords {
  return wordsIn("actions", en, wanted);
}
