import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { SentBackWords } from "./shape.ts";

export type { SentBackWords };

export function pickSentBackWords(wanted: Wanted = []): SentBackWords {
  return wordsIn("sentback", en, wanted);
}
