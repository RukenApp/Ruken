import { readFileSync } from "node:fs";

const SIGNS: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/** What a person reads in some HTML, one line for each stretch of text between two tags. */
export function textOf(html: string): string[] {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/<[^>]*>/)
    .map(text =>
      text
        .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, sign => SIGNS[sign]!)
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
}

/** The same, of a page's one article. */
export function articleOf(html: string): string[] {
  const [article, ...more] = html.match(/<article[\s\S]*?<\/article>/g) ?? [];
  if (!article || more.length) throw new Error("Expected one article");
  return textOf(article);
}

/**
 * The words of a legal page, as ruken.io showed them on 2026-12-22, before these pages moved into the public frame. A change
 * made to those words on purpose changes the file too.
 */
export function legalText(name: "terms" | "privacy" | "cookies" | "maker-agreement"): string[] {
  return readFileSync(`tests/features/pages/legal-text/${name}.txt`, "utf8").trimEnd().split(/\r?\n/);
}
