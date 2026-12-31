import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ContactWordsShape } from "./shape.ts";

export type { ContactWordsShape };

export function pickContactWords(wanted: Wanted = []): ContactWordsShape {
  return wordsIn("contact", en, wanted);
}
