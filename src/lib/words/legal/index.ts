import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { LegalWordsShape } from "./shape.ts";

export type { LegalWordsShape };

export function pickLegalWords(wanted: Wanted = []): LegalWordsShape {
  return wordsIn("legal", en, wanted);
}
