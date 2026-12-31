import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { JoiningWords } from "./shape.ts";

export type { JoiningWords };

export function pickJoiningWords(wanted: Wanted = []): JoiningWords {
  return wordsIn("joining", en, wanted);
}
