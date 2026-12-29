import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { HistoryWords } from "./shape.ts";

export type { HistoryWords };

export function pickHistoryWords(wanted: Wanted = []): HistoryWords {
  return wordsIn("history", en, wanted);
}
