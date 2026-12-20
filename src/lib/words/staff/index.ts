import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { StaffWords } from "./shape.ts";

export type { StaffWords };

function folder(): Record<string, StaffWords> {
  try {
    return import.meta.glob<StaffWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickStaffWords(wanted: string | readonly string[] = []): StaffWords {
  return pickLanguage(languages, en, wanted);
}
