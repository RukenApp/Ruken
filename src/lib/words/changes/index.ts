import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ChangesWords } from "./shape.ts";

export type { ChangesWords };

export function pickChangesWords(wanted: Wanted = []): ChangesWords {
  return wordsIn("changes", en, wanted);
}
