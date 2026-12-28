import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { VersionWords } from "./shape.ts";

export type { VersionWords };

function folder(): Record<string, VersionWords> {
  try {
    return import.meta.glob<VersionWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickVersionWords(wanted: string | readonly string[] = []): VersionWords {
  return pickLanguage(languages, en, wanted);
}
