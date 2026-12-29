import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MakerPagesWordsShape } from "./shape.ts";

export type { MakerPagesWordsShape };

export function pickMakerPagesWords(wanted: Wanted = []): MakerPagesWordsShape {
  return wordsIn("makerpages", en, wanted);
}
