import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyWords } from "./shape.ts";

export type { MoneyWords };

function folder(): Record<string, MoneyWords> {
  try {
    return import.meta.glob<MoneyWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickMoneyWords(wanted: string | readonly string[] = []): MoneyWords {
  return pickLanguage(languages, en, wanted);
}
