import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { HistoryWords } from "./shape.ts";

export type { HistoryWords };

function folder(): Record<string, HistoryWords> {
  try {
    return import.meta.glob<HistoryWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickHistoryWords(wanted: string | readonly string[] = []): HistoryWords {
  return pickLanguage(languages, en, wanted);
}
