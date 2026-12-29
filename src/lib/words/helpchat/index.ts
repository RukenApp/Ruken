import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpChatWordsShape } from "./shape.ts";

export type { HelpChatWordsShape };

export function pickHelpChatWords(wanted: Wanted = []): HelpChatWordsShape {
  return wordsIn("helpchat", en, wanted);
}
