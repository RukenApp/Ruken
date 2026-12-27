import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { EmailWords } from "./shape.ts";

export type { EmailWords };

function folder(): Record<string, EmailWords> {
  try {
    return import.meta.glob<EmailWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickEmailWords(wanted: string | readonly string[] = []): EmailWords {
  return pickLanguage(languages, en, wanted);
}
