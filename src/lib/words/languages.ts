// Which languages Ruken has, read from the names of the words files, and which of them someone gets. Kept out of
// index.ts, which every page brings.
import { languages } from "./index.ts";

const LANGUAGE_FILE = /(?:^|\/)(?:([a-z]+)\/)?([a-z]{2,3}(?:-[A-Z]{2}|-[A-Z][a-z]{3})?)\.ts$/;

/** The language and the folder a words file is for, by its name; null for a file that isn't named for a language. */
export function languageOf(path: string): { language: string; folder: string } | null {
  const [, folder = "", language] = LANGUAGE_FILE.exec(path) ?? [];
  return language ? { language, folder } : null;
}

/** Adds words files to the languages Ruken can speak here. */
export function addWords(files: Record<string, unknown>) {
  for (const [path, words] of Object.entries(files)) {
    const file = languageOf(path);
    if (!file) continue;
    const { language, folder } = file;
    languages.set(language, (languages.get(language) ?? new Map<string, unknown>()).set(folder, words));
  }
}

/** A language and the letters it is written in: `zh-TW` is written another way than `zh-CN`, and `pt-PT` the same as `pt-BR`. */
function written(tag: string) {
  try {
    const { language, script } = new Intl.Locale(tag.trim().replaceAll("_", "-")).maximize();
    return language + "-" + script;
  } catch {
    return null;
  }
}

/** The first wanted language Ruken has, by its whole name or as another country writes it; English when none match. */
export function languageFor(wanted: readonly string[], have: Iterable<string> = languages.keys()): string {
  const all = [...have];
  for (const tag of wanted) {
    if (all.includes(tag)) return tag;
    const way = written(tag),
      hit = way && all.find(language => written(language) === way);
    if (hit) return hit;
  }
  return "en";
}
