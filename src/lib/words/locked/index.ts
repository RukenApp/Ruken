import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { LockedWords } from "./shape.ts";

export type { LockedWords };

export function pickLockedWords(wanted: Wanted = []): LockedWords {
  return wordsIn("locked", en, wanted);
}
