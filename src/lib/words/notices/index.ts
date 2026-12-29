import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { NoticesWords } from "./shape.ts";

export type { NoticesWords };

export function pickNoticesWords(wanted: Wanted = []): NoticesWords {
  return wordsIn("notices", en, wanted);
}
