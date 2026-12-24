import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { MakerPagesWordsShape } from "./shape.ts";

export type { MakerPagesWordsShape };

function folder(): Record<string, MakerPagesWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<MakerPagesWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, MakerPagesWordsShape> = languagesFrom(folder());

export function pickMakerPagesWords(wanted: string | readonly string[] = []): MakerPagesWordsShape {
  return pickLanguage(languages, en, wanted);
}
