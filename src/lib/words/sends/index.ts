import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { SendWords } from "./shape.ts";

export type { SendWords };

function folder(): Record<string, SendWords> {
  try {
    return import.meta.glob<SendWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickSendWords(wanted: string | readonly string[] = []): SendWords {
  return pickLanguage(languages, en, wanted);
}
