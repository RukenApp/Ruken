import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { EditionWords } from "./shape.ts";

export type { EditionWords };

function folder(): Record<string, EditionWords> {
  try {
    return import.meta.glob<EditionWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickEditionWords(wanted: string | readonly string[] = []): EditionWords {
  return pickLanguage(languages, en, wanted);
}
