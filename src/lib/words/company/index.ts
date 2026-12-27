import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { CompanyWordsShape } from "./shape.ts";

export type { CompanyWordsShape };

export function pickCompanyWords(wanted: Wanted = []): CompanyWordsShape {
  return wordsIn("company", en, wanted);
}
