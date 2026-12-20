import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { LegalWordsShape } from "./shape.ts";

export type { LegalWordsShape };

function folder(): Record<string, LegalWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<LegalWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, LegalWordsShape> = languagesFrom(folder());

export function pickLegalWords(wanted: string | readonly string[] = []): LegalWordsShape {
  return pickLanguage(languages, en, wanted);
}
