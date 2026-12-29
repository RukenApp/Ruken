import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { CreatorsWords } from "./shape.ts";

export type { CreatorsWords };

export function pickCreatorsWords(wanted: Wanted = []): CreatorsWords {
  return wordsIn("creators", en, wanted);
}
