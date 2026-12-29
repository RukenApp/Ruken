import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyWords } from "./shape.ts";

export type { MoneyWords };

export function pickMoneyWords(wanted: Wanted = []): MoneyWords {
  return wordsIn("money", en, wanted);
}
