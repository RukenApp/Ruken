import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { UsingWords } from "./shape.ts";

export type { UsingWords };

export function pickUsingWords(wanted: Wanted = []): UsingWords {
  return wordsIn("using", en, wanted);
}
