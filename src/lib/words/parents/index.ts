import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ParentsWords } from "./shape.ts";

export type { ParentsWords };

export function pickParentsWords(wanted: Wanted = []): ParentsWords {
  return wordsIn("parents", en, wanted);
}
