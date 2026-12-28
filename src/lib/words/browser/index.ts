import { languagesFrom, pickLanguage } from "../index.ts";
import { words as en } from "./en.ts";
import type { BrowserWords } from "./shape.ts";


function folder(): Record<string, BrowserWords> {
  try {
    return import.meta.glob<BrowserWords>(["./*.ts", "!./index.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

const languages: ReadonlyMap<string, BrowserWords> = languagesFrom(folder());

export function pickBrowserWords(wanted: string | readonly string[] = []): BrowserWords {
  return pickLanguage(languages, en, wanted);
}
