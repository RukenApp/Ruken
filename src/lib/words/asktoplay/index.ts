import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { AskToPlayWords } from "./shape.ts";

export type { AskToPlayWords };

export function pickAskToPlayWords(wanted: Wanted = []): AskToPlayWords {
  return wordsIn("asktoplay", en, wanted);
}
