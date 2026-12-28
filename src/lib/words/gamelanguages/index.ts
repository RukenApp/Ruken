import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { LanguagesWords } from "./shape.ts";

export type { LanguagesWords };

function folder(): Record<string, LanguagesWords> {
  try {
    return import.meta.glob<LanguagesWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickLanguagesWords(wanted: string | readonly string[] = []): LanguagesWords {
  return pickLanguage(languages, en, wanted);
}
