import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpDeskWordsShape } from "./shape.ts";

export type { HelpDeskWordsShape };

export function pickHelpDeskWords(wanted: Wanted = []): HelpDeskWordsShape {
  return wordsIn("helpdesk", en, wanted);
}
