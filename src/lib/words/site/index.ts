import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { SiteWordsShape } from "./shape.ts";

export type { SiteWordsShape };

function folder(): Record<string, SiteWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<SiteWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, SiteWordsShape> = languagesFrom(folder());

export function pickSiteWords(wanted: string | readonly string[] = []): SiteWordsShape {
  return pickLanguage(languages, en, wanted);
}
