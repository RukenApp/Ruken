import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { VersionWords } from "./shape.ts";

export type { VersionWords };

export function pickVersionWords(wanted: Wanted = []): VersionWords {
  return wordsIn("versions", en, wanted);
}
