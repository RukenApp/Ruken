import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { StudiosWords } from "./shape.ts";

export type { StudiosWords };

function folder(): Record<string, StudiosWords> {
  try {
    return import.meta.glob<StudiosWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickStudiosWords(wanted: string | readonly string[] = []): StudiosWords {
  return pickLanguage(languages, en, wanted);
}
