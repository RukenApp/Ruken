import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { PlayerNewsWords } from "./shape.ts";

export type { PlayerNewsWords };

export function pickPlayerNewsWords(wanted: Wanted = []): PlayerNewsWords {
  return wordsIn("playernews", en, wanted);
}
