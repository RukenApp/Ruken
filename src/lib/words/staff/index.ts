import { wordsIn, type Wanted } from "../index.ts";
import { words as en } from "./en.ts";
import type { StaffWords } from "./shape.ts";

export type { StaffWords };

export function pickStaffWords(wanted: Wanted = []): StaffWords {
  return wordsIn("staff", en, wanted);
}
