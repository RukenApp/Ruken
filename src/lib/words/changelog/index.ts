import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { ChangelogWordsShape } from "./shape.ts";

export type { ChangelogWordsShape };

export function pickChangelogWords(wanted: Wanted = []): ChangelogWordsShape {
  return wordsIn("changelog", en, wanted);
}
