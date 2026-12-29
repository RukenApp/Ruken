import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { EditionWords } from "./shape.ts";

export type { EditionWords };

export function pickEditionWords(wanted: Wanted = []): EditionWords {
  return wordsIn("editions", en, wanted);
}
