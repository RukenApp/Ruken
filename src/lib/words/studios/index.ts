import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { StudiosWords } from "./shape.ts";

export type { StudiosWords };

export function pickStudiosWords(wanted: Wanted = []): StudiosWords {
  return wordsIn("studios", en, wanted);
}
