import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { YouWords } from "./shape.ts";

export type { YouWords };

function folder(): Record<string, YouWords> {
  try {
    return import.meta.glob<YouWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickYouWords(wanted: string | readonly string[] = []): YouWords {
  return pickLanguage(languages, en, wanted);
}
