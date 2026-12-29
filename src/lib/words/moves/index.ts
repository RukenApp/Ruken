import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { MovesWords } from "./shape.ts";

export type { MovesWords };

export function pickMovesWords(wanted: Wanted = []): MovesWords {
  return wordsIn("moves", en, wanted);
}
