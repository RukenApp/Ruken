// Which words folders each part of the site can reach, read from the imports in the code. `src/lib/words/parts.ts` is held to it.
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

const IMPORT = /(?:import|export)\s+(type\s+)?(?:[^"';]*?from\s*)?"(\.[^"]+)"|import\(\s*"(\.[^"]+)"\s*\)/g;
/** A card that a barrel hands on without importing it: `export const PeopleList = import.meta.glob("./PeopleList.svelte")`. Whoever takes it brings it. */
const LATER = /const\s+(\w+)\s*=\s*import\.meta\.glob(?:<(?:[^()]|\(\))*?>)?\(\s*"(\.[^"]+\.svelte)"/g;
const TAKES = /import\s+\{([^}]*)\}\s*from\s*"(\.[^"]+)"/g;
const ROUTES = resolve("src/routes") + "/",
  WORDS = resolve("src/lib/words") + "/";

/** The files a file brings to a browser, now or later. */
function brings(file: string): string[] {
  const found: string[] = [],
    text = readFileSync(file, "utf8");
  for (const [, type, now, later] of text.matchAll(IMPORT)) {
    const path = resolve(dirname(file), (now ?? later)!);
    if (!type && !/\/server\/|\.server\./.test(path) && existsSync(path) && statSync(path).isFile()) found.push(path);
  }
  for (const [, names, from] of text.matchAll(TAKES)) {
    const barrel = resolve(dirname(file), from!);
    if (!barrel.endsWith(".ts") || !existsSync(barrel)) continue;
    const taken = names!.split(",").map(name => name.trim().split(" as ")[0]);
    for (const [, name, card] of readFileSync(barrel, "utf8").matchAll(LATER))
      if (taken.includes(name)) found.push(resolve(dirname(barrel), card!));
  }
  return found;
}

function foldersFrom(files: string[]): string[] {
  const seen = new Set(files),
    folders = new Set<string>();
  // A Set hands out what is added while it is read, so this walks everything the files lead to.
  for (const file of seen) {
    const [folder, inside] = file.startsWith(WORDS) ? file.slice(WORDS.length).split("/") : [];
    if (inside && existsSync(WORDS + folder + "/es.ts")) folders.add(folder!);
    for (const next of brings(file)) seen.add(next);
  }
  return [...folders].sort();
}

/** The words folders the frame reaches, and those each first part of an address adds to them. */
export function wordsReached() {
  const frame = foldersFrom(["+layout.svelte", "+error.svelte"].map(file => ROUTES + file));
  const parts: Record<string, string[]> = {};
  for (const file of globSync("src/routes/**/+{page,layout,error}.{svelte,ts}")) {
    const [first, second = ""] = resolve(file).slice(ROUTES.length).split("/");
    if (first!.startsWith("+") || first === "(missing)") continue;
    const part =
      first === "(public)" ? (second.startsWith("+page") ? "" : second) : first === "[handle=at]" ? "@" : first!;
    if (!part.startsWith("+")) (parts[part] ??= []).push(resolve(file));
  }
  const publicFrame = globSync("src/routes/(public)/+{layout,error}.{svelte,ts}").map(file => resolve(file));
  const isPublic = (files: string[]) => files.some(file => file.startsWith(ROUTES + "(public)/"));
  return {
    frame,
    parts: Object.fromEntries(
      Object.entries(parts)
        .map(([part, files]) => [
          part,
          foldersFrom([...files, ...(isPublic(files) ? publicFrame : [])]).filter(folder => !frame.includes(folder)),
        ])
        .sort(([a], [b]) => (a! < b! ? -1 : 1)),
    ) as Record<string, string[]>,
  };
}
