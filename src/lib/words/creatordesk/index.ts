import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { CreatorDeskWords } from "./shape.ts";

export type { CreatorDeskWords };

function folder(): Record<string, CreatorDeskWords> {
  try {
    return import.meta.glob<CreatorDeskWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickCreatorDeskWords(wanted: string | readonly string[] = []): CreatorDeskWords {
  return pickLanguage(languages, en, wanted);
}
