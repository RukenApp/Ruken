// The languages a browser can fetch. Each file is asked for on its own, so nobody downloads the words of the others.
import { addWords, languageOf } from "./languages.ts";

const files = import.meta.glob(["./**/[a-z][a-z].ts", "./**/[a-z][a-z][a-z].ts", "./**/[a-z][a-z]-*.ts", "!./**/en.ts"], { import: "words" });

/** Every language someone can pick: those with this folder's own words. */
export const installed = ["en", ...Object.keys(files).map(languageOf).flatMap(file => file?.folder === "" ? [file.language] : [])];

export async function loadWords(language: string) {
  const wanted = Object.entries(files).filter(([path]) => languageOf(path)?.language === language);
  addWords(Object.fromEntries(await Promise.all(wanted.map(async ([path, load]) => [path, await load()] as const))));
}
