// Picks the words for a person's language. English is always here. Every other language is files named for it, in this
// folder and the ones in it (`fr.ts`, `maker/fr.ts`): the server has them all (every.ts), and a browser fetches the
// one its page is in before it draws anything (loading.ts). So a new language is its files and nothing else changes.
import { words as en } from "./en.ts";
import type { WordsShape } from "./shape.ts";

export type { WordsShape };

/** The language a page is in, as src/features/shell/languages.ts settled it from what the person asked for. */
export type Wanted = string | readonly string[];

/** Each language's words by the folder they are in; this folder's own are under "". */
export const languages = new Map<string, Map<string, unknown>>([["en", new Map()]]);

/** A folder's words in the first wanted language Ruken has here, or in English while that language has none there. */
export function wordsIn<T>(folder: string, english: T, wanted: Wanted): T {
  const language = [wanted].flat().find(tag => languages.has(tag)) ?? "en";
  return (languages.get(language)!.get(folder) as T | undefined) ?? english;
}

export function pickWords(wanted: Wanted = []): WordsShape {
  return wordsIn("", en, wanted);
}
