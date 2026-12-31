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

/** What there is of a game in one language: its maker's words, and what our AI said for the rest. Null is a line it had nothing for. */
interface Kept extends Spoken {
  asked: ReadonlySet<string>;
}
/** The game's words in the first language of this person's that it can be read in, or null when that is English. */
export async function readingFor(slug: string, wanted: readonly string[]): Promise<Kept | null> {
  const codes = codesFor(wanted);
  if (!codes.length) return null;
  const { makers, ours } = await wordsFor(slug, codes),
    code = codes.find(each => makers.some(row => row.code === each) || FOR_READERS.includes(each));
  if (!code) return null;
  const theirs = spoken({ code, words: makers.find(row => row.code === code)?.words ?? [] }),
    lines = ours.filter(line => line.code === code && !theirs.words.has(line.from)),
    said = lines.flatMap(({ from, to }) => (to === null ? [] : [[from, to] as const]));
  return {
    code,
    words: new Map([...theirs.words, ...said]),
    byAi: new Set(said.map(([from]) => from)),
    asked: new Set(lines.map(({ from }) => from)),
  };
}

const missingIn = (page: GamePage, kept: Kept): Source[] =>
  (FOR_READERS as readonly string[]).includes(kept.code)
    ? readOn(page).filter(({ from }) => !kept.words.has(from) && !kept.asked.has(from))
    : [];

/** A page as this person reads it now, and the language our AI could still put the rest of it in. */
export function pageFor(page: GamePage, kept: Kept | null, { translator }: Pick<AppRoot, "translator">) {
  if (!kept) return { game: page, translate: null };
  return {
    game: pageIn(page, kept),
    translate: translator.name !== "off" && missingIn(page, kept).length ? kept.code : null,
  };
}

/** A web or mail address that the English doesn't have. */
const strange = (to: string, from: string) =>
  (to.match(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/giu) ?? []).some(address => !from.includes(address));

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
  if (!kept || !lines.length) return kept?.words.size ? "done" : "none";
  if (!(await mayTranslate(id, kept.code, clock))) return "busy";
  const now = () => new Date(clock.epochMs());
  const asks = {
    code: kept.code,
    language: englishName(kept.code),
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
    kept.code,
    now(),
    hold && { hold, costMicros: answer?.costMicros ?? hold.micros },
    // A line it left out of an answer that came isn't asked for again, and one that says the same as the English is none.
    lines.flatMap(({ from, part }, at) => {
      if (!said || said[at] === undefined) return [];
      const to = usable(said[at], { part, most: mostOf(part) });
      return [{ from, to: to === null || to === from || strange(to, from) ? null : to }];
    }),
  );
  return said ? "done" : "none";
}
