// The component library's own lint rules (spec 2026-12-12, criteria 1 and 9), run by `bun lint`:
// 1. no raw colour, size, radius or glass value anywhere under src/ except the tokens file and the emails;
// 2. no English typed into a block, a route or a feature's screen: every visible word and spoken name comes from the
//    words files (src/lib/words/<language>.ts) or a prop. Stories are left out: their words are sample data;
// 3. a focus that waits for the page to change goes through giveFocus (src/lib/ui/give-focus.ts says why).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { slashed } from "./paths.ts";

const TOKENS = "src/lib/ui/tokens.css";
/** Mail apps read no variables, so emails carry the values. tests/lib/server/mail-look.test.ts holds them to the tokens. */
const MAIL = "src/lib/server/mail-look.ts";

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

// Spoken names: any letters in them are words a person hears.
const SPOKEN = new Set(["aria-label", "aria-description", "title", "alt", "placeholder"]);
// Attributes whose values are addresses, styling or drawing, never words.
const NOT_WORDS = new Set([
  "class",
  "style",
  "href",
  "src",
  "srcset",
  "sizes",
  "id",
  "d",
  "viewbox",
  "points",
  "transform",
  "xmlns",
  "accept",
  "autocomplete",
  "rel",
  "media",
]);
// A quoted value reads as words when it starts with a capital or holds a space: "Save game", not "main" or "rest".
const reads = (value: string) =>
  /[A-Za-z]/.test(value) && (/^\s*[A-Z]/.test(value) || /[A-Za-z]\s+[A-Za-z]/.test(value));

/** Where each top-level {expression} of the markup starts and ends. */
function expressions(markup: string): { from: number; to: number }[] {
  const spans: { from: number; to: number }[] = [];
  let depth = 0;
  let from = 0;
  let quote = "";
  for (let at = 0; at < markup.length; at++) {
    const ch = markup[at];
    if (depth > 0 && quote) {
      if (ch === "\\") at++;
      else if (ch === quote) quote = "";
    } else if (depth > 0 && ch === "/" && markup[at + 1] === "/")
      at = markup.indexOf("\n", at) === -1 ? markup.length : markup.indexOf("\n", at);
    else if (depth > 0 && ch === "/" && markup[at + 1] === "*")
      at = markup.indexOf("*/", at) === -1 ? markup.length : markup.indexOf("*/", at) + 1;
    else if (depth > 0 && (ch === '"' || ch === "'" || ch === "`")) quote = ch;
    else if (ch === "{") {
      if (depth++ === 0) from = at;
    } else if (ch === "}" && depth > 0 && --depth === 0) spans.push({ from, to: at + 1 });
  }
  return spans;
}

/**
 * English typed into one Svelte file: quoted attributes and props that read as words (spoken names whatever they
 * hold), quoted strings inside {expressions}, and words between tags.
 */
export function typedWords(text: string): string[] {
  const markup = text
    .replace(/<script[\s\S]*?<\/script>/g, all => " ".repeat(all.length))
    .replace(/<style[\s\S]*?<\/style>/g, all => " ".repeat(all.length))
    .replace(/<!--[\s\S]*?-->/g, all => " ".repeat(all.length));
  const marks: { at: number; what: string }[] = [];
  const spans = expressions(markup);
  // Strings written inside {expressions}: {"Hello"}, {open ? "Close it" : "Open it"}, label={"Save"}.
  // Left out: an event handler's code, and a string compared with ===, which is a key name ("Escape"), not words.
  for (const { from, to } of spans) {
    if (/\bon\w+=$/.test(markup.slice(Math.max(0, from - 40), from))) continue;
    const code = markup.slice(from, to).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, all => " ".repeat(all.length));
    for (const m of code.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
      const value = m[1] ?? m[2] ?? m[3] ?? "";
      const at = m.index ?? 0;
      const compared = /[!=]==?\s*$/.test(code.slice(0, at)) || /^\s*[!=]==?/.test(code.slice(at + m[0].length));
      if (compared) continue;
      const chunks = m[3] === undefined ? [value] : value.split(/\$\{[^}]*\}/);
      for (const chunk of chunks) if (reads(chunk.trim())) marks.push({ at: from + at, what: chunk.trim() });
    }
  }
  // Every {expression} blanked, so what is left is the markup a person reads as typed.
  let bare = markup;
  for (const { from, to } of spans) bare = bare.slice(0, from) + " ".repeat(to - from) + bare.slice(to);
  // Quoted attributes and props, in double or single quotes.
  for (const m of bare.matchAll(/(?<=\s)([A-Za-z][\w:.-]*)=(?:"([^"]*)"|'([^']*)')/g)) {
    const name = m[1] ?? "";
    const value = (m[2] ?? m[3] ?? "").trim();
    const key = name.toLowerCase();
    if (key.startsWith("data-") || key.startsWith("on") || NOT_WORDS.has(key)) continue;
    if (SPOKEN.has(key) ? /[A-Za-z]/.test(value) : reads(value))
      marks.push({ at: m.index ?? 0, what: `${name}="${value}"` });
  }
  // Words between tags.
  for (const m of bare.matchAll(/>([^<>]*)</g)) {
    const words = (m[1] ?? "").trim();
    if (/[A-Za-z]/.test(words)) marks.push({ at: m.index ?? 0, what: words });
  }
  return marks.sort((a, b) => a.at - b.at).map(mark => mark.what);
}

/** Svelte files whose words must come from the words files: the library's blocks, every route and every feature. */
export function checksWords(file: string): boolean {
  return /^src\/(lib\/ui|routes|features)\//.test(file) && file.endsWith(".svelte");
}

/**
 * A block, route or feature that imports en.ts itself would speak English whatever language was picked: they take
 * words from getWords() (blocks) or pickWords() (the root). Only the words code itself reads en.ts.
 */
export function readsEnglishDirectly(file: string, text: string): boolean {
  if (!/^src\/(lib\/ui|routes|features)\//.test(file) || file === "src/lib/ui/words.ts") return false;
  return /(?:from\s+|import\s*\(\s*)["'][^"']*words\/(?:[^"']*\/)?en(\.ts)?["']/.test(text);
}

/** Each bare `.focus(` that comes after a wait for the page to be drawn, in the same function or value of a component. */
export function bareFocus(text: string): string[] {
  const script = /<script lang="ts">([\s\S]*?)<\/script>/.exec(text)?.[1] ?? "";
  return script
    .split(/^(?= {2}(?:export )?(?:async function|function|const|let|\$effect|onMount)\b)/m)
    .flatMap(part => part.slice(part.search(/\b(?:tick|shown|drawn)\(\)|$/)).split("\n"))
    .filter(line => /\.focus\(/.test(line))
    .map(line => line.trim());
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    if (name === "generated") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

if (process.argv[1]?.endsWith("library-lint.ts")) {
  const root = process.cwd();
  let bad = 0;
  for (const path of walk(join(root, "src"))) {
    const file = slashed(relative(root, path));
    if (!/\.(svelte|css|ts)$/.test(file) || file === TOKENS || file === MAIL) continue;
    const text = readFileSync(path, "utf8");
    for (const { what } of rawValues(text)) {
      console.error(`${file}: ${what} belongs in ${TOKENS}`);
      bad++;
    }
    if (readsEnglishDirectly(file, text)) {
      console.error(`${file}: imports words/en.ts; take words from getWords() so the picked language shows`);
      bad++;
    }
    if (checksWords(file))
      for (const line of bareFocus(text)) {
        console.error(
          `${file}: ${line} can be refused in Safari after a change; use giveFocus (src/lib/ui/give-focus.ts)`,
        );
        bad++;
      }
    if (checksWords(file))
      for (const what of typedWords(text)) {
        console.error(`${file}: ${what} is typed in; take it from the words files (src/lib/words/en.ts first)`);
        bad++;
      }
  }
  if (bad > 0) process.exit(1);
  console.log("library-lint: no raw values, no typed words, no bare focus after a change");
}
