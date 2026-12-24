import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { StoreWords } from "./shape.ts";

export type { StoreWords };

function folder(): Record<string, StoreWords> {
  try {
    return import.meta.glob<StoreWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickStoreWords(wanted: string | readonly string[] = []): StoreWords {
  return pickLanguage(languages, en, wanted);
}
