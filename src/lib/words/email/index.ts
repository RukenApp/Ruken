import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { EmailWords } from "./shape.ts";

export type { EmailWords };

export function pickEmailWords(wanted: Wanted = []): EmailWords {
  return wordsIn("email", en, wanted);
}
