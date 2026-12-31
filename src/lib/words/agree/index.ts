import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { AgreeWords } from "./shape.ts";

export type { AgreeWords };

export function pickAgreeWords(wanted: Wanted = []): AgreeWords {
  return wordsIn("agree", en, wanted);
}
