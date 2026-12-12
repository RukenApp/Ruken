// Reads a JSON-with-comments file (wrangler.jsonc): line and block comments and trailing commas are taken out, strings
// are left as they are.
import { readFileSync } from "node:fs";

export function readJsonc(path: string): unknown {
  const text = readFileSync(path, "utf8");
  let out = "";
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (char === '"') {
      const start = at;
      for (at++; at < text.length && text[at] !== '"'; at++) if (text[at] === "\\") at++;
      out += text.slice(start, at + 1);
    } else if (char === "/" && text[at + 1] === "/") {
      while (at < text.length && text[at] !== "\n") at++;
      out += "\n";
    } else if (char === "/" && text[at + 1] === "*") {
      at = text.indexOf("*/", at + 2) + 1;
    } else out += char;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
}
