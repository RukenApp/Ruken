import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { MoneyDeskWords } from "./shape.ts";

export type { MoneyDeskWords };

function folder(): Record<string, MoneyDeskWords> {
  try {
    return import.meta.glob<MoneyDeskWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickMoneyDeskWords(wanted: string | readonly string[] = []): MoneyDeskWords {
  return pickLanguage(languages, en, wanted);
}
