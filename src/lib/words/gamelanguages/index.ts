import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { LanguagesWords } from "./shape.ts";

export type { LanguagesWords };

export function pickLanguagesWords(wanted: Wanted = []): LanguagesWords {
  return wordsIn("gamelanguages", en, wanted);
}
