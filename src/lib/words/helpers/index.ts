import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelperWords } from "./shape.ts";

export type { HelperWords };

function folder(): Record<string, HelperWords> {
  try {
    return import.meta.glob<HelperWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickHelperWords(wanted: string | readonly string[] = []): HelperWords {
  return pickLanguage(languages, en, wanted);
}
