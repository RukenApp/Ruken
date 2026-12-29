import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { NumbersWords } from "./shape.ts";

export type { NumbersWords };

export function pickNumbersWords(wanted: Wanted = []): NumbersWords {
  return wordsIn("numbers", en, wanted);
}
