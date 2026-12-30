import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { AppWords } from "./shape.ts";

export type { AppWords };

export function pickAppWords(wanted: Wanted = []): AppWords {
  return wordsIn("app", en, wanted);
}
