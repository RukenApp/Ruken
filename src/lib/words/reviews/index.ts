import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ReviewWords } from "./shape.ts";

export type { ReviewWords };

export function pickReviewWords(wanted: Wanted = []): ReviewWords {
  return wordsIn("reviews", en, wanted);
}
