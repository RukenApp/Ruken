// What a player reads of a game in their own language. Two lines that belong together, such as an update's title and its words, change
// together or not at all, so nobody reads half of one in each language.
import type { GamePage } from "../games/games.browser.ts";
import { sourcesOf, type Pair, type Source } from "./lines.ts";
import { codesFor } from "./names.ts";
import { languageOf } from "./repository.ts";

/** A game's own words in one language. `code` goes on what is shown in it, for a screen reader and for words that run from the right. */
export interface Spoken {
  code: string;
  words: ReadonlyMap<string, string>;
  /** The English of what our AI wrote and nobody looked at. Whoever reads it is told so, and can see the original. */
  byAi: ReadonlySet<string>;
}

export const spoken = ({ code, words }: { code: string; words: readonly Pair[] }): Spoken => ({
  code,
  words: new Map(words.map(({ from, to }) => [from, to])),
  byAi: new Set(),
});

/** The game's words in the first language of this person's that its maker added, or null when English is what they read. */
export async function spokenFor(slug: string, wanted: readonly string[]): Promise<Spoken | null> {
  const codes = codesFor(wanted),
    found = codes.length ? await languageOf(slug, codes) : null;
  return found && spoken(found);
}

/**
 * `of` with each of these parts in the language, and which one it is in. As it was when one of them isn't translated. `was` is its English
 * when our AI wrote any of it.
 */
function said<T extends object, K extends keyof T>(
  of: T,
  parts: readonly K[],
  { code, words, byAi }: Spoken,
): T & { in?: string; was?: Pick<T, K> } {
  const next: Partial<Record<keyof T, string>> = {};
  for (const part of parts) {
    const to = words.get(of[part] as string);
    if (to === undefined) return of;
    next[part] = to;
  }
  const ours = parts.filter(part => byAi.has(of[part] as string)),
    // A title such as "Version 1.2" is the same in both.
    ai = ours.some(part => next[part] !== of[part]);
  // Our AI left all of it as it was, so it is still English.
  if (ours.length === parts.length && !ai) return of;
  return {
    ...of,
    ...next,
    in: code,
    ...(ai && { was: Object.fromEntries(parts.map(part => [part, of[part]])) as Pick<T, K> }),
  };
}

/** A game's page as this person reads it. A secret achievement says nothing in any language until it is earned. */
export function pageIn(page: GamePage, language: Spoken | null): GamePage {
  if (!language) return page;
  const about = language.words.get(page.about),
    ai = language.byAi.has(page.about);
  return {
    ...page,
    ...(about !== undefined &&
      !(ai && about === page.about) && {
        about,
        aboutIn: language.code,
        ...(ai && { aboutWas: page.about }),
      }),
    updates: page.updates.map(post => said(post, ["title", "body"], language)),
    achievements: page.achievements.map(award =>
      award.title === null ? award : said(award, ["title", "description"], language),
    ),
  };
}

/** An update further down than these stays in English, so a game that has many never costs much. */
const UPDATES = 10;
/** What our AI may put in another language: the words of a page as someone sees it, so nothing that isn't out and no secret. */
export const readOn = ({ about, updates, achievements }: GamePage): Source[] =>
  sourcesOf({
    about,
    updates: updates.slice(0, UPDATES),
    achievements: achievements.flatMap(({ title, description, secret }) =>
      secret || title === null || description === null ? [] : [{ title, description }],
    ),
    extras: [],
  });

/** What a game sells as this person reads it. */
export const extraIn = <T extends { name: string; says: string }>(
  extra: T,
  language: Spoken | null,
): T & { in?: string } => (language ? said(extra, ["name", "says"], language) : extra);
