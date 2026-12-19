import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { ReviewWords } from "./shape.ts";

export type { ReviewWords };

function folder(): Record<string, ReviewWords> {
  try {
    return import.meta.glob<ReviewWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickReviewWords(wanted: string | readonly string[] = []): ReviewWords {
  return pickLanguage(languages, en, wanted);
}
