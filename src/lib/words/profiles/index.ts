import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { ProfileWords } from "./shape.ts";

export type { ProfileWords };

function folder(): Record<string, ProfileWords> {
  try {
    return import.meta.glob<ProfileWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickProfileWords(wanted: string | readonly string[] = []): ProfileWords {
  return pickLanguage(languages, en, wanted);
}
