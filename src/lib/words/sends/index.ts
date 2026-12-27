import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { SendWords } from "./shape.ts";

export type { SendWords };

export function pickSendWords(wanted: Wanted = []): SendWords {
  return wordsIn("sends", en, wanted);
}
