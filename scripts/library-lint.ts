// The component library's own lint rules (spec 2026-12-12, criteria 1 and 9), run by `bun lint`:
// 1. no raw colour, size, radius or glass value anywhere under src/ except the tokens file;
// 2. no English typed into a block, a route or a feature's screen: every visible word and spoken name comes from the
//    words files (src/lib/words/<language>.ts) or a prop. Stories are left out: their words are sample data.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const TOKENS = "src/lib/ui/tokens.css";

/** Raw values in one file's text, each with what it is. */
export function rawValues(text: string): { what: string }[] {
  const found: { what: string; at: number }[] = [];
  const add = (what: string, at: number) => found.push({ what, at });
  for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) add(`colour ${m[0]}`, m.index ?? 0);
  for (const m of text.matchAll(/\b(rgba?|hsla?)\(/g)) add(`colour ${(m[1] ?? "").replace(/a$/, "")}(`, m.index ?? 0);
  for (const m of text.matchAll(/border(?:-[a-z-]+)?-radius\s*:\s*([^;}{]+)/g))
    if (!/^\s*var\(--[\w-]+\)\s*$/.test(m[1] ?? "")) add(`radius ${(m[1] ?? "").trim().split(/\s+/)[0]}`, m.index ?? 0);
  for (const m of text.matchAll(/corner-shape\s*:\s*([^;}{]+)/g))
    if (!/^\s*var\(--[\w-]+\)\s*$/.test(m[1] ?? "")) add(`corner ${(m[1] ?? "").trim()}`, m.index ?? 0);
  for (const m of text.matchAll(/backdrop-filter\s*:/g)) add("backdrop-filter", m.index ?? 0);
  for (const m of text.matchAll(/(?<![\w-])-?\d*\.?\d+px\b/g)) add(`size ${m[0]}`, m.index ?? 0);
  return found.sort((a, b) => a.at - b.at).map(({ what }) => ({ what }));
}

const SPOKEN = /\b(aria-label|title|alt|placeholder)="([^"{]*[A-Za-z][^"{]*)"/g;

/** English typed into one Svelte block: spoken names written as literals, and words between tags. */
export function typedWords(text: string): string[] {
  const markup = text
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const found: string[] = [];
  const marks: { at: number; what: string }[] = [];
  for (const m of markup.matchAll(SPOKEN)) marks.push({ at: m.index ?? 0, what: `${m[1]}="${m[2]}"` });
  // Words between tags, once every {expression} is taken out.
  let bare = markup;
  for (let before = ""; before !== bare; ) {
    before = bare;
    bare = bare.replace(/\{[^{}]*\}/g, (all: string) => " ".repeat(all.length));
  }
  for (const m of bare.matchAll(/>([^<>]*)</g)) {
    const words = (m[1] ?? "").trim();
    if (/[A-Za-z]/.test(words)) marks.push({ at: m.index ?? 0, what: words });
  }
  for (const mark of marks.sort((a, b) => a.at - b.at)) found.push(mark.what);
  return found;
}

/** Svelte files whose words must come from the words files: the library's blocks, every route and every feature. */
export function checksWords(file: string): boolean {
  return /^src\/(lib\/ui|routes|features)\//.test(file) && file.endsWith(".svelte");
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

if (process.argv[1]?.endsWith("library-lint.ts")) {
  const root = process.cwd();
  let bad = 0;
  for (const path of walk(join(root, "src"))) {
    const file = relative(root, path);
    if (!/\.(svelte|css|ts)$/.test(file) || file === TOKENS) continue;
    const text = readFileSync(path, "utf8");
    for (const { what } of rawValues(text)) {
      console.error(`${file}: ${what} belongs in ${TOKENS}`);
      bad++;
    }
    if (checksWords(file))
      for (const what of typedWords(text)) {
        console.error(`${file}: ${what} is typed in; take it from the words files (src/lib/words/en.ts first)`);
        bad++;
      }
  }
  if (bad > 0) process.exit(1);
  console.log("library-lint: no raw values, no typed words");
}
