import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { ActionWords } from "./shape.ts";

export type { ActionWords };

function folder(): Record<string, ActionWords> {
  try {
    return import.meta.glob<ActionWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickActionWords(wanted: string | readonly string[] = []): ActionWords {
  return pickLanguage(languages, en, wanted);
}
