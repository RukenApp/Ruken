import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ComputersWords } from "./shape.ts";

export type { ComputersWords };

export function pickComputersWords(wanted: Wanted = []): ComputersWords {
  return wordsIn("computers", en, wanted);
}
