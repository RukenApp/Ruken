import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { MovesWords } from "./shape.ts";

export type { MovesWords };

function folder(): Record<string, MovesWords> {
  try {
    return import.meta.glob<MovesWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickMovesWords(wanted: string | readonly string[] = []): MovesWords {
  return pickLanguage(languages, en, wanted);
}
