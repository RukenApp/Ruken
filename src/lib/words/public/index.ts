import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { PublicWordsShape } from "./shape.ts";

export type { PublicWordsShape };

export function pickPublicWords(wanted: Wanted = []): PublicWordsShape {
  return wordsIn("public", en, wanted);
}
