import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { SiteWordsShape } from "./shape.ts";

export type { SiteWordsShape };

export function pickSiteWords(wanted: Wanted = []): SiteWordsShape {
  return wordsIn("site", en, wanted);
}
