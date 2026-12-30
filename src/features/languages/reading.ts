// What a player reads of a game in their own language. Two lines that belong together, such as an update's title and its words, change
// together or not at all, so nobody reads half of one in each language.
import type { GamePage } from "../games/games.browser.ts";
import type { Pair } from "./lines.ts";
import { codesFor } from "./names.ts";
import { languageOf } from "./repository.ts";

/** A game's own words in one language. `code` goes on what is shown in it, for a screen reader and for words that run from the right. */
export interface Spoken {
  code: string;
  words: ReadonlyMap<string, string>;
}

export const spoken = ({ code, words }: { code: string; words: readonly Pair[] }): Spoken => ({
  code,
  words: new Map(words.map(({ from, to }) => [from, to])),
});

/** The game's words in the first language of this person's that its maker added, or null when English is what they read. */
export async function spokenFor(slug: string, wanted: readonly string[]): Promise<Spoken | null> {
  const codes = codesFor(wanted),
    found = codes.length ? await languageOf(slug, codes) : null;
  return found && spoken(found);
}

/** `of` with each of these parts in the language, and which one it is in. As it was when one of them isn't translated. */
function said<T extends object>(of: T, parts: readonly (keyof T)[], { code, words }: Spoken): T & { in?: string } {
  const next: Partial<Record<keyof T, string>> = {};
  for (const part of parts) {
    const to = words.get(of[part] as string);
    if (to === undefined) return of;
    next[part] = to;
  }
  return { ...of, ...next, in: code };
}

/** A game's page as this person reads it. A secret achievement says nothing in any language until it is earned. */
export function pageIn(page: GamePage, language: Spoken | null): GamePage {
  if (!language) return page;
  const about = language.words.get(page.about);
  return {
    ...page,
    ...(about !== undefined && { about, aboutIn: language.code }),
    updates: page.updates.map(post => said(post, ["title", "body"], language)),
    achievements: page.achievements.map(award =>
      award.title === null ? award : said(award, ["title", "description"], language),
    ),
  };
}

/** What a game sells as this person reads it. */
export const extraIn = <T extends { name: string; says: string }>(
  extra: T,
  language: Spoken | null,
): T & { in?: string } => (language ? said(extra, ["name", "says"], language) : extra);
