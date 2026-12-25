import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { HelpDeskWordsShape } from "./shape.ts";

export type { HelpDeskWordsShape };

function folder(): Record<string, HelpDeskWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<HelpDeskWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, HelpDeskWordsShape> = languagesFrom(folder());

export function pickHelpDeskWords(wanted: string | readonly string[] = []): HelpDeskWordsShape {
  return pickLanguage(languages, en, wanted);
}
