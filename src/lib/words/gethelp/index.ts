import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { GetHelpWordsShape } from "./shape.ts";

export type { GetHelpWordsShape };

function folder(): Record<string, GetHelpWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<GetHelpWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, GetHelpWordsShape> = languagesFrom(folder());

export function pickGetHelpWords(wanted: string | readonly string[] = []): GetHelpWordsShape {
  return pickLanguage(languages, en, wanted);
}
