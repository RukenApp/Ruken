import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { TryWords } from "./shape.ts";

export type { TryWords };

export function pickTryWords(wanted: Wanted = []): TryWords {
  return wordsIn("tries", en, wanted);
}
