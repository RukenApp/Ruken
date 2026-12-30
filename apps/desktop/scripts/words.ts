// Writes ui/words.js, the words of No connection in every language of the website, out of the website's own words. Cargo runs it with
// each build (src-tauri/build.rs).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const words = join(import.meta.dirname, "../../../src/lib/words"),
  to = join(import.meta.dirname, "../ui/words.js");

async function wordsOf(file: string) {
  const [site, app] = await Promise.all(
    [join(words, file), join(words, "app", file)].map(path => import(pathToFileURL(path).href)),
  );
  return { ...site.words.noConnection, again: site.words.common.tryAgain, wifi: app.words.openNetwork };
}

const files = readdirSync(join(words, "app")).filter(file => !["index.ts", "shape.ts"].includes(file));
const all = Object.fromEntries(await Promise.all(files.map(async file => [file.slice(0, -3), await wordsOf(file)])));
const text =
  "// Made by scripts/words.ts. Don't change it here.\nwindow.WORDS = " + JSON.stringify(all, null, 2) + ";\n";
// Writing it again would make Cargo build again.
let before = "";
try {
  before = readFileSync(to, "utf8");
} catch {
  /* The first time. */
}
if (before !== text) writeFileSync(to, text);
