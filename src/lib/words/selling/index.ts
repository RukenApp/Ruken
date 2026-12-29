import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { SellingWords } from "./shape.ts";

export type { SellingWords };

export function pickSellingWords(wanted: Wanted = []): SellingWords {
  return wordsIn("selling", en, wanted);
}
