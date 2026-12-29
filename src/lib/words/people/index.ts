import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { PeopleWordsShape } from "./shape.ts";

export type { PeopleWordsShape };

export function pickPeopleWords(wanted: Wanted = []): PeopleWordsShape {
  return wordsIn("people", en, wanted);
}
