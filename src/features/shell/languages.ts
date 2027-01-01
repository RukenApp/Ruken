import type { Cookies } from "@sveltejs/kit";
import { spoken } from "../../lib/words/every.ts";
import { languageFor } from "../../lib/words/languages.ts";

/** The language of this browser: one picked in it while signed out ("ja"), or an account's, copied from it ("ja.account"). */
export const LANGUAGE_COOKIE = "rk_lang";
const COPIED = ".account";

/** The cookie's language, and whether it is an account's. The next person to sign in here never picked that one. */
export function languageHere(cookies: { get(name: string): string | undefined }) {
  const value = cookies.get(LANGUAGE_COOKIE) ?? "",
    copied = value.endsWith(COPIED);
  return { language: copied ? value.slice(0, -COPIED.length) : value, copied };
}

/** Copies an account's language to this browser, so the page is in it from the first request, also once they sign out. */
export function copyLanguage(cookies: Cookies, language: string, secure: boolean) {
  cookies.set(LANGUAGE_COOKIE, language + COPIED, {
    path: "/",
    sameSite: "lax",
    maxAge: 31_536_000,
    httpOnly: false,
    secure,
  });
}

/** The language a request is answered in: the one picked on the Language card, else the first the browser asks for that Ruken has. */
export function languageOfRequest(request: Request, cookies: { get(name: string): string | undefined }): string {
  return languageFor(askedLanguages(request, cookies), spoken);
}

/** Every language someone asks for, best first, also those Ruken doesn't have: a maker's game can. An address can name one
 *  (`/help?lang=es`): search engines send no language, and list each page in every one by it (src/routes/sitemap.xml). */
export function askedLanguages(request: Request, cookies: { get(name: string): string | undefined }): string[] {
  return [
    languageHere(cookies).language,
    new URL(request.url).searchParams.get("lang") ?? "",
    ...wantedLanguages(request.headers.get("accept-language")),
  ];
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
      const [key, value] = param.split("=").map(piece => piece.trim());
      if (key === "q") weight = value !== undefined && /^\d(?:\.\d{0,3})?$/.test(value) ? Number(value) : NaN;
    }
    if (!(weight > 0)) return;
    asked.push({ tag, weight, at });
  });
  return asked.sort((a, b) => b.weight - a.weight || a.at - b.at).map(({ tag }) => tag);
}
