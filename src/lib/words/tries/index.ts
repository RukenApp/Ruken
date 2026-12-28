import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { TryWords } from "./shape.ts";

export type { TryWords };

function folder(): Record<string, TryWords> {
  try {
    return import.meta.glob<TryWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickTryWords(wanted: string | readonly string[] = []): TryWords {
  return pickLanguage(languages, en, wanted);
}
