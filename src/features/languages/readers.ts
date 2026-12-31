// A game's page in the language of whoever reads it, by itself (the owner, 2026-12-31: "like Twitter auto translate"). What its maker wrote
// in that language comes first. The rest our AI writes the first time somebody needs it, once for everyone, and nobody checks it, so the page
// says that it is a translation and shows the original at a press.
import { systemClock, type Clock } from "../../lib/clock.ts";
import { mostOf as mostCost } from "../../lib/server/ai-cost.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { GamePage } from "../games/games.browser.ts";
import { setAside } from "../record/record.ts";
import { mostOf, type Source } from "./lines.ts";
import { codesFor, englishName, type LanguageCode } from "./names.ts";
import { pageIn, readOn, spoken, type Spoken } from "./reading.ts";
import { keepTranslations, mayTranslate, wordsFor } from "./repository.ts";
import { usable } from "./written.ts";

/** What our AI writes: the languages Ruken itself is in. A maker can add any other. */
export const FOR_READERS: readonly LanguageCode[] = ["es", "pt-BR", "ja", "ko", "zh-Hans", "fr", "ru"];

/** What there is of a game for one person. */
interface Reading {
  /** Its words in each language of theirs that it has any in, the one they want most first. */
  words: Spoken[];
  /** The language they want most, when our AI can write it, and the lines that need no asking: written already, or it had nothing for them. */
  asks: { code: LanguageCode; has: ReadonlySet<string> } | null;
}
export async function readingFor(slug: string, wanted: readonly string[]): Promise<Reading | null> {
  const codes = codesFor(wanted);
  if (!codes.length) return null;
  const { makers, ours } = await wordsFor(slug, codes),
    best = codes.find(each => makers.some(row => row.code === each) || FOR_READERS.includes(each));
  if (!best) return null;
  const inIt = (code: LanguageCode): Spoken => {
    const theirs = spoken({ code, words: makers.find(row => row.code === code)?.words ?? [] }),
      said = ours.flatMap(({ code: each, from, to }) =>
        each !== code || to === null || theirs.words.has(from) ? [] : [[from, to] as const],
      );
    return { code, words: new Map([...theirs.words, ...said]), byAi: new Set(said.map(([from]) => from)) };
  };
  return {
    words: codes.map(inIt).filter(({ words }) => words.size),
    asks: FOR_READERS.includes(best)
      ? {
          code: best,
          has: new Set([
            ...inIt(best).words.keys(),
            ...ours.filter(({ code }) => code === best).map(({ from }) => from),
          ]),
        }
      : null,
  };
}

const missingIn = (page: GamePage, { asks }: Reading): Source[] =>
  asks ? readOn(page).filter(({ from }) => !asks.has.has(from)) : [];

/** Each part of a page in the first of these languages that has it: what somebody wrote in their next one is better than English. */
function pageInAny(page: GamePage, words: readonly Spoken[]): GamePage {
  const pages = words.map(language => pageIn(page, language)),
    first = <T extends { in?: string }>(was: T[], of: (page: GamePage) => T[]) =>
      was.map((one, at) => pages.map(each => of(each)[at]!).find(each => each.in) ?? one),
    about = pages.find(({ aboutIn }) => aboutIn);
  return {
    ...page,
    ...(about && { about: about.about, aboutIn: about.aboutIn, aboutWas: about.aboutWas }),
    updates: first(page.updates, ({ updates }) => updates),
    achievements: first(page.achievements, ({ achievements }) => achievements),
  };
}

/** A page as this person reads it now, and the language our AI could still put the rest of it in. */
export function pageFor(page: GamePage, kept: Reading | null, { translator }: Pick<AppRoot, "translator">) {
  if (!kept) return { game: page, translate: null };
  return {
    game: pageInAny(page, kept.words),
    translate: translator.name !== "off" && kept.asks && missingIn(page, kept).length ? kept.asks.code : null,
  };
}

/** The web and mail addresses in a text, without the full stop or bracket after one. In Japanese the next word follows with no space. */
const addressesIn = (text: string) =>
  (text.match(/(?:https?:\/\/|www\.)[\w\-.~:/?#[\]@!$&'()*+,;=%]*|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi) ?? []).map(address =>
    address.replace(/[.,;:!?'()[\]]+$/, ""),
  );
/** Whether a translation has an address that its English doesn't. */
export function strange(to: string, from: string) {
  const known = new Set(addressesIn(from));
  return addressesIn(to).some(address => !known.has(address));
}

/**
 * Has our AI put the rest of a page in this person's language. `page` is the page as they may see it. The answer is whether there is more to
 * read now, or `busy` when somebody else asked a moment ago. It never throws for what our AI does.
 */
export async function translatePage(
  page: GamePage,
  id: string,
  wanted: readonly string[],
  { translator }: Pick<AppRoot, "translator">,
  clock: Clock = systemClock,
): Promise<"done" | "none" | "busy"> {
  if (translator.name === "off") return "none";
  const kept = await readingFor(page.slug, wanted),
    lines = kept ? missingIn(page, kept) : [];
  if (!kept?.asks || !lines.length) return kept?.words.length ? "done" : "none";
  const { code } = kept.asks;
  if (!(await mayTranslate(id, code, clock))) return "busy";
  const now = () => new Date(clock.epochMs());
  const asks = {
    code,
    language: englishName(code),
    game: page.name,
    lines: lines.map(({ from, part }) => ({ from, part, most: mostOf(part) })),
  };
  const hold =
    translator.name === "vendor"
      ? await setAside({ lane: "languages", micros: mostCost(translator, asks), at: now() })
      : null;
  // Nothing is left of the month's money, so people read the original.
  if (typeof hold === "string") return "none";
  const answer = await translator.translate(asks).catch(() => null);
  const said = answer?.got === "said" ? answer.lines : null;
  await keepTranslations(
    id,
    code,
    now(),
    hold && { hold, costMicros: answer?.costMicros ?? hold.micros },
    // One it can't translate, or that we can't use, isn't asked for again. One nobody answered is.
    lines.flatMap(({ from, part }, at) => {
      if (!said || said[at] === undefined) return [];
      const to = usable(said[at], { part, most: mostOf(part) });
      return [{ from, to: to === null || strange(to, from) ? null : to }];
    }),
  );
  return said ? "done" : "none";
}
