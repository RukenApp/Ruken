import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { TalkWords } from "./shape.ts";

export type { TalkWords };

function folder(): Record<string, TalkWords> {
  try {
    return import.meta.glob<TalkWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Bun runs the unit tests without Vite.
    return { "./en.ts": en };
  }
}

const languages = languagesFrom(folder());

export function pickTalkWords(wanted: string | readonly string[] = []): TalkWords {
  return pickLanguage(languages, en, wanted);
}
