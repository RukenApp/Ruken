import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { RulesWords } from "./shape.ts";

export function pickRulesWords(wanted: Wanted = []): RulesWords {
  return wordsIn("rules", en, wanted);
}
