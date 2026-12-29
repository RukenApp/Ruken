import { spoken } from "../../lib/words/every.ts";
import { languageFor } from "../../lib/words/languages.ts";

/** The language a request is answered in: the one picked on the Language card, else the first the browser asks for that Ruken has. */
export function languageOfRequest(request: Request, cookies: { get(name: string): string | undefined }): string {
  return languageFor(askedLanguages(request, cookies), spoken);
}

/** Every language someone asks for, best first, also those Ruken doesn't have: a maker's game can. */
export function askedLanguages(request: Request, cookies: { get(name: string): string | undefined }): string[] {
  return [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
}

// The languages a person's browser asks for, best first, read from its Accept-Language header. Ties keep the
// browser's order; the wildcard, a zero weight and anything unreadable are dropped.
const TAG = /^[A-Za-z]{1,8}(?:[-_][A-Za-z0-9]{1,8})*$/;

export function wantedLanguages(header: string | null): string[] {
  if (!header) return [];
  const asked: { tag: string; weight: number; at: number }[] = [];
  header.split(",").forEach((part, at) => {
    const [rawTag = "", ...params] = part.split(";");
    const tag = rawTag.trim();
    if (!TAG.test(tag)) return;
    let weight = 1;
    for (const param of params) {
      const [key, value] = param.split("=").map((piece) => piece.trim());
      if (key === "q") weight = value !== undefined && /^\d(?:\.\d{0,3})?$/.test(value) ? Number(value) : NaN;
    }
    if (!(weight > 0)) return;
    asked.push({ tag, weight, at });
  });
  return asked.sort((a, b) => b.weight - a.weight || a.at - b.at).map(({ tag }) => tag);
}
