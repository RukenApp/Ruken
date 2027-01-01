import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { PickingWords } from "./shape.ts";

export type { PickingWords };

export function pickPickingWords(wanted: Wanted = []): PickingWords {
  return wordsIn("picking", en, wanted);
}
