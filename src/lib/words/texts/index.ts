import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { TextWordsShape } from "./shape.ts";

export type { TextWordsShape };

export function pickTextWords(wanted: Wanted = []): TextWordsShape {
  return wordsIn("texts", en, wanted);
}
