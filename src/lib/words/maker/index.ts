import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MakerWordsShape } from "./shape.ts";

export type { MakerWordsShape };

export function pickMakerWords(wanted: Wanted = []): MakerWordsShape {
  return wordsIn("maker", en, wanted);
}
