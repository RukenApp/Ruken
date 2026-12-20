import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpWordsShape } from "./shape.ts";

export type { HelpWordsShape };

function folder(): Record<string, HelpWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<HelpWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, HelpWordsShape> = languagesFrom(folder());

export function pickHelpWords(wanted: string | readonly string[] = []): HelpWordsShape {
  return pickLanguage(languages, en, wanted);
}
