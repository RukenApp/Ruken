import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { PeopleWordsShape } from "./shape.ts";

export type { PeopleWordsShape };

function folder(): Record<string, PeopleWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<PeopleWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, PeopleWordsShape> = languagesFrom(folder());

export function pickPeopleWords(wanted: string | readonly string[] = []): PeopleWordsShape {
  return pickLanguage(languages, en, wanted);
}
