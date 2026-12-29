import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { BrowserWords } from "./shape.ts";

export function pickBrowserWords(wanted: Wanted = []): BrowserWords {
  return wordsIn("browser", en, wanted);
}
