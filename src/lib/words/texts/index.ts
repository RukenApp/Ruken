import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { TextWordsShape } from "./shape.ts";

export type { TextWordsShape };

function folder(): Record<string, TextWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<TextWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, TextWordsShape> = languagesFrom(folder());

export function pickTextWords(wanted: string | readonly string[] = []): TextWordsShape {
  return pickLanguage(languages, en, wanted);
}
