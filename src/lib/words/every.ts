// The server can speak every language, as each of its requests can come from someone else. It reads one when the first
// request for it comes: all seven at once would be about 3 MB to run before the Worker answers anybody, and Cloudflare
// refuses a Worker that takes too long to start.
import { addWords, languageOf } from "./languages.ts";

function files(): Record<string, () => Promise<unknown>> {
  try {
    // Vite turns this into one import per file at build time.
    return import.meta.glob(["./**/[a-z][a-z].ts", "./**/[a-z][a-z][a-z].ts", "./**/[a-z][a-z]-*.ts", "!./**/en.ts"], {
      import: "words",
    });
  } catch {
    // Outside Vite (bun's unit tests) there is no glob: English alone.
    return {};
  }
}

const found = files(),
  read = new Set(["en"]);

/** Every language Ruken has, read or not. */
export const spoken = [...new Set(["en", ...Object.keys(found).flatMap(path => languageOf(path)?.language ?? [])])];

/** Reads a language's words, once: after it, `pickWords(language)` and the others give them. */
export async function speak(language: string) {
  if (read.has(language)) return;
  const wanted = Object.entries(found).filter(([path]) => languageOf(path)?.language === language);
  // Nothing half read is kept for the next request, which asks for the files again: a Worker's requests may not wait on each other's.
  addWords(Object.fromEntries(await Promise.all(wanted.map(async ([path, load]) => [path, await load()] as const))));
  read.add(language);
}
