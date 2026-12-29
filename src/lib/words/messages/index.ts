import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MessageWords } from "./shape.ts";

export type { MessageWords };

export function pickMessageWords(wanted: Wanted = []): MessageWords {
  return wordsIn("messages", en, wanted);
}
