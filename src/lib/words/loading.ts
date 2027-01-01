// The languages a browser can fetch. Each file is asked for on its own, so nobody downloads the words of the others.
import { languages } from "./index.ts";
import { addWords, languageOf } from "./languages.ts";
import { foldersAt } from "./parts.ts";

const files = import.meta.glob(
  ["./**/[a-z][a-z].ts", "./**/[a-z][a-z][a-z].ts", "./**/[a-z][a-z]-*.ts", "!./**/en.ts"],
  { import: "words" },
);

/** Every language someone can pick: those with this folder's own words. */
export const installed = [
  "en",
  ...Object.keys(files)
    .map(languageOf)
    .flatMap(file => (file?.folder === "" ? [file.language] : [])),
];

/** The page answers no press until these are here, so they get this long. After it, the page goes on in English. */
const LONGEST_MS = 5000;

/**
 * Fetches the words a page at `path` says in a language, or all of them without a path. All or none come: a page half in English
 * is worse than one in English. What is here already isn't asked for again.
 */
export async function loadWords(language: string, path?: string, within = LONGEST_MS) {
  const folders = path === undefined ? null : foldersAt(path);
  const wanted = Object.entries(files).filter(([file]) => {
    const words = languageOf(file);
    return (
      words?.language === language &&
      (folders?.has(words.folder) ?? true) &&
      !languages.get(language)?.has(words.folder)
    );
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The words took too long.")), within);
  });
  try {
    addWords(
      Object.fromEntries(
        await Promise.race([late, Promise.all(wanted.map(async ([path, load]) => [path, await load()] as const))]),
      ),
    );
  } finally {
    clearTimeout(timer);
  }
}
