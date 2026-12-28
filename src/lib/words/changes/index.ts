import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { ChangesWords } from "./shape.ts";

export type { ChangesWords };

function folder(): Record<string, ChangesWords> {
  try {
    return import.meta.glob<ChangesWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickChangesWords(wanted: string | readonly string[] = []): ChangesWords {
  return pickLanguage(languages, en, wanted);
}
