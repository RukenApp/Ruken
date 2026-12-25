// Picks the words for a person's language. Every file in this folder named for a language (`en.ts`, `fr.ts`,
// `pt-BR.ts`) is found on its own, so a new language is one new file and nothing else changes.
import { words as en } from "./en.ts";
import type { WordsShape } from "./shape.ts";

export type { WordsShape };

const LANGUAGE_FILE = /(?:^|\/)([a-z]{2,3}(?:-[A-Z]{2})?)\.ts$/;

/** The languages among a folder's modules, by the name of their file; files not named for a language are left out. */
export function languagesFrom<T>(files: Record<string, T>): Map<string, T> {
  const found = new Map<string, T>();
  for (const [path, words] of Object.entries(files)) {
    const name = LANGUAGE_FILE.exec(path)?.[1];
    if (name) found.set(name, words);
  }
  return found;
}

function folder(): Record<string, WordsShape> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob<WordsShape>(["./*.ts", "!./index.ts", "!./relative-time.ts", "!./format.ts", "!./short.ts", "!./shape.ts"], {
      eager: true,
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return { "./en.ts": en };
  }
}

export const languages: ReadonlyMap<string, WordsShape> = languagesFrom(folder());

/**
 * The words for the first wanted language Ruken has, trying each one whole (`pt-BR`) and then by its language
 * alone (`pt`); English when none match. `wanted` is in the person's order, as the browser sends it.
 */
export function pickWords(wanted: string | readonly string[] = []): WordsShape {
  return pickLanguage(languages, en, wanted);
}

export function pickLanguage<T>(available: ReadonlyMap<string, T>, fallback: T, wanted: string | readonly string[]): T {
  const list = typeof wanted === "string" ? [wanted] : wanted;
  for (const tag of list) {
    const [language = "", country] = tag.trim().split(/[-_]/);
    const whole = country ? `${language.toLowerCase()}-${country.toUpperCase()}` : language.toLowerCase();
    const hit = available.get(whole) ?? available.get(language.toLowerCase());
    if (hit) return hit;
  }
  return fallback;
}
