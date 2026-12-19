import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { GamePageWords } from "./shape.ts";

export type { GamePageWords };

function folder(): Record<string, GamePageWords> {
  try {
    return import.meta.glob<GamePageWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickGamePageWords(wanted: string | readonly string[] = []): GamePageWords {
  return pickLanguage(languages, en, wanted);
}
