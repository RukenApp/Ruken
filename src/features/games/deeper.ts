import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import { percentOfTens as part, tens } from "../../lib/tens.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import type { Deeper, Group, Said } from "./deeper-shape.ts";
import {
  cameOnTablet,
  addClipDays,
  clipsWithDays,
  cameGroups,
  clipCountLimit,
  keepCame,
  longFeedPlays,
  nextDayOfGamesLike,
  type ClipSeen,
} from "./repository.ts";

// The deeper half of a maker's Numbers: from the feed to playing, each clip, and what brought players, what they played on and where they
// live. Everyone gets totals, and nobody a group under 10.

/**
 * The UTC day the live Privacy page first said `Where you came from`, `What makers see` and `Clips you see`, as "2027-01-31". Null until it
 * does, and that is the one gate for what is kept of them and for every card that shows them. Set it only with the owner's yes to those
 * lines, in the commit that moves `PRIVACY_CHANGED` to that day. A test holds them together.
 */
export const DEEPER_SINCE: string | null = "2026-12-27";
/** Whether any of it is kept and shown: from the start of that UTC day on. A preview is always open, because nobody real is there. */
export const deeperOpen = (
  root: { auth: { production: boolean } },
  since: string | null = DEEPER_SINCE,
  clock: Clock = systemClock,
) => !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));

const SOURCES = ["feed", "feed_page", "maker_page", "friend", "search", "other"] as const;
type PlayedOn = "phone" | "tablet" | "computer";
export type Source = (typeof SOURCES)[number];

/** Where somebody was before a page, by the address their browser says they came from. `null` is anywhere else, also outside Ruken. */
function placeOf(referer: string | null, origin: string): "feed" | "maker_page" | "friend" | "search" | null {
  if (!referer || !URL.canParse(referer)) return null;
  const { origin: site, pathname } = new URL(referer);
  if (site !== origin) return null;
  if (pathname === "/feed/your-turn") return "friend";
  if (pathname === "/feed" || pathname.startsWith("/feed/")) return "feed";
  if (pathname === "/search") return "search";
  return pathname.startsWith("/@") ? "maker_page" : null;
}

/** What brought somebody to a play. What the address says wins, because the page before can be sign-in or an age check. */
export function sourceOfPlay(by: string | null, referer: string | null, origin: string): Source {
  return SOURCES.find(source => source === by) ?? placeOf(referer, origin) ?? "other";
}

/** What a game page hands on to Play as `by`. Null when it can't say, and then nothing is added to the address. */
export function handedOn(referer: string | null, origin: string): Source | null {
  const place = placeOf(referer, origin);
  return place === "feed" ? "feed_page" : place;
}

export const keepWhatBrought = (sessionId: string, source: Source, device: PlayedOn) =>
  keepCame(sessionId, source, device);

/** Says so of a play that has a device at all. */
export const playedOnTablet = async (sessionId: string) => {
  await cameOnTablet(sessionId);
};

/** Clips that one call can speak of. */
export const CLIPS_AT_ONCE = 10;
const CLIP = /^[a-z2-7]{10}\/(?:upright|wide)-[0-9a-f]{16}$/;
/** What a feed says it saw, or null when it says anything else. Each fact is once for a clip, so a page can't send a number. */
export function readClipCounts(body: Record<string, unknown>): ClipSeen[] | null {
  const { clips, ...rest } = body;
  if (Object.keys(rest).length || !Array.isArray(clips) || !clips.length || clips.length > CLIPS_AT_ONCE) return null;
  const seen = new Map<string, ClipSeen>();
  for (const one of clips as unknown[]) {
    if (!one || typeof one !== "object") return null;
    const { clip, shown = false, watched = false, played = false, ...more } = one as Record<string, unknown>;
    if (
      Object.keys(more).length ||
      typeof clip !== "string" ||
      !CLIP.test(clip) ||
      seen.has(clip) ||
      typeof shown !== "boolean" ||
      typeof watched !== "boolean" ||
      typeof played !== "boolean" ||
      !(shown || watched || played)
    )
      return null;
    const [publicId, name] = clip.split("/") as [string, string];
    seen.set(clip, { publicId, name, shown, watched, played });
  }
  return [...seen.values()];
}
export { clipCountLimit };
/** Adds one to today's counts of each clip that is in a live game now. A maker's own look at their game doesn't count. */
export const countClipDays = (seen: ClipSeen[], viewerId: string | null, clock: Clock = systemClock) =>
  addClipDays(seen, viewerId, chicagoDayOf(clock.epochMs()));

const numbers = inAsked(language => pickMakerWords(language).numbers);
const said = (n: number): Said => tens(n) ?? numbers.few;

/**
 * Each group's part of all who are in a group of 10 or more. The small ones are only named, and left out of the whole too: with them in it,
 * the parts that are said would give away how many the small ones have. Each is counted to the nearest 10 first, so one more player moves nothing.
 */
function shares(groups: { key: string; people: number }[]): Group[] {
  const known = groups.map(({ key, people }) => ({ key, people: tens(people) })),
    whole = known.reduce((sum, { people }) => sum + (people ?? 0), 0);
  return known.map(({ key, people }) => ({
    key,
    share: people === null ? numbers.few : Math.round((100 * people) / whole),
  }));
}
const PLACES = 4;
/** The biggest countries, and all the others as one. */
function places(groups: { key: string; people: number }[]): Group[] {
  const named = groups.filter(({ people }) => people >= 10).slice(0, PLACES),
    rest = groups.filter(group => !named.includes(group));
  const people = rest.reduce((sum, { people }) => sum + people, 0);
  return shares([...named, ...(people ? [{ key: "other", people }] : [])]);
}

/** Clips are counted by whole days. A period that starts in the middle of a day leaves that day out, and all time leaves out nothing. */
export async function deeperNumbers(
  gameId: string,
  { start, end, all = false }: { start: Date; end: Date; all?: boolean },
  since: string | null = DEEPER_SINCE,
): Promise<Deeper> {
  const after = chicagoDayOf(start.getTime());
  const [{ total, clips }, stayed, groups] = await Promise.all([
    clipsWithDays(gameId, all ? null : after),
    longFeedPlays(gameId, start, end),
    cameGroups(gameId, start, end),
  ]);
  const of = (what: string) => groups.filter(group => group.what === what).map(({ key, people }) => ({ key, people }));
  const rows = clips.map(({ shape, n, poster, shown, played }) => ({
    shape,
    n,
    poster,
    shown: said(shown),
    tapped: part(played, shown),
  }));
  // One clip is no contest, and neither are two that do as well.
  const top = Math.max(...rows.map(row => row.tapped ?? 0)),
    best = rows.filter(row => row.tapped === top);
  return {
    since: since !== null && since > after ? since : null,
    feed: {
      shown: said(total.shown),
      watched: said(total.watched),
      played: said(total.played),
      stayed: said(stayed),
      ofWatched: part(total.played, total.watched),
      ofPlayed: part(stayed, total.played),
    },
    clips: rows.map(row => ({ ...row, best: rows.length > 1 && best.length === 1 && best[0] === row })),
    sources: shares(of("source")),
    devices: shares(of("device")),
    places: places(of("country")),
  };
}

/** Fewer games than this say too much of each one. */
const GAMES_LIKE = 5;
/** Of the games that share a genre, how many people in 100 come back the next day, to the nearest 5. Null while too few games or people can say. */
export async function gamesLike(gameId: string, clock: Clock = systemClock): Promise<number | null> {
  const end = clock.now().toZonedDateTimeISO(CALENDAR_ZONE),
    start = end.subtract({ days: 28 });
  const { games, eligible, returned } = await nextDayOfGamesLike(
    gameId,
    new Date(start.epochMilliseconds),
    new Date(end.epochMilliseconds),
  );
  return games < GAMES_LIKE || returned < 10 ? null : 5 * Math.round((20 * returned) / eligible);
}
