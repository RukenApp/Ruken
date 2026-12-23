import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { PublicWordsShape } from "./shape.ts";

export type { PublicWordsShape };

function folder(): Record<string, PublicWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<PublicWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, PublicWordsShape> = languagesFrom(folder());

export function pickPublicWords(wanted: string | readonly string[] = []): PublicWordsShape {
  return pickLanguage(languages, en, wanted);
}
