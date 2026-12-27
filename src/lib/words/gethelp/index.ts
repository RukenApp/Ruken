import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { GetHelpWordsShape } from "./shape.ts";

export type { GetHelpWordsShape };

export function pickGetHelpWords(wanted: Wanted = []): GetHelpWordsShape {
  return wordsIn("gethelp", en, wanted);
}
