import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyPageWords } from "./shape.ts";

export type { MoneyPageWords };

function folder(): Record<string, MoneyPageWords> {
  try {
    return import.meta.glob<MoneyPageWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickMoneyPageWords(wanted: string | readonly string[] = []): MoneyPageWords {
  return pickLanguage(languages, en, wanted);
}
