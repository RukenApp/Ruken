import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyDeskWords } from "./shape.ts";

export type { MoneyDeskWords };

export function pickMoneyDeskWords(wanted: Wanted = []): MoneyDeskWords {
  return wordsIn("moneydesk", en, wanted);
}
