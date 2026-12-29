import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { AppsWordsShape } from "./shape.ts";

export type { AppsWordsShape };

export function pickAppsWords(wanted: Wanted = []): AppsWordsShape {
  return wordsIn("apps", en, wanted);
}
