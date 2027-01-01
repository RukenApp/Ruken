import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { SettingsWords } from "./shape.ts";

export type { SettingsWords };

export function pickSettingsWords(wanted: Wanted = []): SettingsWords {
  return wordsIn("settings", en, wanted);
}
