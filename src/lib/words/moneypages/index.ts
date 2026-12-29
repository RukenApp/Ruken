import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyPageWords } from "./shape.ts";

export type { MoneyPageWords };

export function pickMoneyPageWords(wanted: Wanted = []): MoneyPageWords {
  return wordsIn("moneypages", en, wanted);
}
