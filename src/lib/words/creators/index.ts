import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { CreatorsWords } from "./shape.ts";

export type { CreatorsWords };

function folder(): Record<string, CreatorsWords> {
  try {
    return import.meta.glob<CreatorsWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickCreatorsWords(wanted: string | readonly string[] = []): CreatorsWords {
  return pickLanguage(languages, en, wanted);
}
