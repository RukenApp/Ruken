import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { NoticesWords } from "./shape.ts";

export type { NoticesWords };

function folder(): Record<string, NoticesWords> {
  try {
    return import.meta.glob<NoticesWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickNoticesWords(wanted: string | readonly string[] = []): NoticesWords {
  return pickLanguage(languages, en, wanted);
}
