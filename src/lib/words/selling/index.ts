import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { SellingWords } from "./shape.ts";

export type { SellingWords };

function folder(): Record<string, SellingWords> {
  try {
    return import.meta.glob<SellingWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickSellingWords(wanted: string | readonly string[] = []): SellingWords {
  return pickLanguage(languages, en, wanted);
}
