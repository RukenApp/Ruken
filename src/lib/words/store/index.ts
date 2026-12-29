import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { StoreWords } from "./shape.ts";

export type { StoreWords };

export function pickStoreWords(wanted: Wanted = []): StoreWords {
  return wordsIn("store", en, wanted);
}
