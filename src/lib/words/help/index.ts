import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpWordsShape } from "./shape.ts";

export type { HelpWordsShape };

export function pickHelpWords(wanted: Wanted = []): HelpWordsShape {
  return wordsIn("help", en, wanted);
}
