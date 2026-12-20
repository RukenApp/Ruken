import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { InboxWordsShape } from "./shape.ts";

export type { InboxWordsShape };

function folder(): Record<string, InboxWordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<InboxWordsShape>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, InboxWordsShape> = languagesFrom(folder());

export function pickInboxWords(wanted: string | readonly string[] = []): InboxWordsShape {
  return pickLanguage(languages, en, wanted);
}
