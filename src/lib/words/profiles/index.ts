import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ProfileWords } from "./shape.ts";

export type { ProfileWords };

export function pickProfileWords(wanted: Wanted = []): ProfileWords {
  return wordsIn("profiles", en, wanted);
}
