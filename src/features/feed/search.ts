import { canList, type ListAge } from "./list-age.ts";
import { ladderFolderOf } from "../games/games.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import type { Browse, FeedRepository, Found, ListedGame, Maker } from "./ports.ts";

// Search, from the feed's top bar: the games on the feed and the makers who made them, found by what a person types.
// A mute hides the maker row but leaves the game searchable. Apply both rules before ranking and truncation.

/** The most of each kind one search shows. */
export const SEARCH_MAX = 20;
/** The longest search that is read; anything past it is left off. */
export const SEARCH_LONGEST = 80;

type SearchDeps = Pick<FeedRepository, "liveGames" | "makersOf"> & {
  discovery?: (viewerId: string | null, ids: string[]) => Promise<{ allowed: Set<string>; muted: ReadonlySet<string> }>;
  /** Which of these makers the viewer follows. */
  followed?(viewerId: string, makerIds: string[]): Promise<ReadonlySet<string>>;
  /** Null while nobody looks for players here. */
  members:
    | ((
        viewerId: string,
        wanted: string,
        address: string,
        omit: string[],
        muted: string[],
      ) => Promise<Candidate[] | null>)
    | null;
  media(key: string): string;
};

export type { Browse, Found } from "./ports.ts";

export type Candidate = Pick<Maker, "handle" | "name" | "photoKey"> & { adult: boolean; following: boolean };

export function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, value => "\\" + value);
}

/**
 * Words as a search compares them: small letters, accents off (so "pokemon" finds "Pokémon"), and every run of spaces
 * one space.
 */
export function plainWords(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * How well `text` matches `wanted` (both plain words): 0 when it starts with it, 1 when a word in it does, 2 when it is
 * anywhere in it, and null when it is not there at all.
 */
export function matchRank(text: string, wanted: string): number | null {
  if (wanted === "") return null;
  if (text.startsWith(wanted)) return 0;
  if (text.includes(` ${wanted}`)) return 1;
  if (text.includes(wanted)) return 2;
  return null;
}

/** The fewest letters a search has before a slip in it is forgiven, and before a second one is. */
const ONE_SLIP = 4,
  TWO_SLIPS = 7;

/** How many letters typed wrong, left out, added or swapped stand between `wanted` and the start of `text`. */
function slips(text: string[], wanted: string[]): number {
  let before: number[] = [],
    row = Array.from({ length: text.length + 1 }, (_, at) => at);
  for (let i = 1; i <= wanted.length; i++) {
    const next = [i];
    for (let j = 1; j <= text.length; j++) {
      const same = wanted[i - 1] === text[j - 1];
      const swapped = i > 1 && j > 1 && wanted[i - 1] === text[j - 2] && wanted[i - 2] === text[j - 1];
      next[j] = Math.min(
        row[j]! + 1,
        next[j - 1]! + 1,
        row[j - 1]! + (same ? 0 : 1),
        swapped ? before[j - 2]! + 1 : Infinity,
      );
    }
    before = row;
    row = next;
  }
  // What is still to be typed is no slip.
  return Math.min(...row);
}

/**
 * How many typing slips `wanted` is from `text` or from a word in it (both plain words), or null when it is too short to
 * tell or too far off. Spaces don't count, so "floorfifty" is "floor fifty".
 */
export function nearMiss(text: string, wanted: string): number | null {
  const typed = [...wanted.replaceAll(" ", "")];
  if (typed.length < ONE_SLIP) return null;
  const words = text.split(" ");
  const least = Math.min(
    ...words.map((_, at) => slips([...words.slice(at).join("")].slice(0, typed.length + 2), typed)),
  );
  return least <= (typed.length < TWO_SLIPS ? 1 : 2) ? least : null;
}

/** The best of several ranks, or null when none matched. */
function best(ranks: (number | null)[]): number | null {
  const found = ranks.filter(rank => rank !== null);
  return found.length === 0 ? null : Math.min(...found);
}

/** Matches first by how well, then by name, so the same search always gives the same order. */
function inOrder<T extends { name: string; slug: string } | { name: string; handle: string }>(
  matches: { rank: number; item: T }[],
): T[] {
  const key = (item: T) => ("slug" in item ? item.slug : item.handle);
  return matches
    .sort(
      (a, b) =>
        a.rank - b.rank || a.item.name.localeCompare(b.item.name, "en") || key(a.item).localeCompare(key(b.item), "en"),
    )
    .slice(0, SEARCH_MAX)
    .map(({ item }) => item);
}

/** Whether `wanted` is the whole word for one of these genres or moods, as the game page's chips and Studio say it, or the English one. */
function isKind(kinds: readonly string[] = [], wanted: string) {
  const said: Record<string, string>[] = [asked(), "en"].map(language => pickMakerWords(language).questions.kinds);
  return kinds.some(kind => said.some(words => plainWords(words[kind] ?? kind) === wanted));
}

/** The most games shown before anything is typed. */
const BROWSE_MAX = 24;

export function createSearch(deps: SearchDeps) {
  /** The live games this person may see, each with the clip its tile shows, and their makers. */
  async function visible(ageBand: ListAge, viewerId: string | null) {
    const live = await deps.liveGames();
    const scope = await deps.discovery?.(viewerId, [...new Set(live.map(g => g.makerUserId))]);
    const games = live.flatMap(game => {
      if (scope && !scope.allowed.has(game.makerUserId)) return [];
      if (!canList(game.ageRating, ageBand)) return [];
      const clip = [...game.clips.upright, ...game.clips.wide].find(item => item.ladder.length > 0);
      return clip ? [{ ...game, clip }] : [];
    });
    const makers =
      games.length === 0
        ? new Map<string, Maker>()
        : await deps.makersOf([...new Set(games.map(game => game.makerUserId))]);
    return { scope, games, makers };
  }
  const tile = (game: ListedGame & { clip: { key: string } }, maker: Maker | undefined) => ({
    slug: game.slug,
    name: game.name,
    oneLine: game.oneLine,
    maker: maker?.name ?? null,
    still: deps.media(ladderFolderOf(game.clip.key) + "poster.jpg"),
  });

  /** What the page shows before anything is typed: the newest games, and the kinds there are to pick from. */
  async function browse(ageBand: ListAge = null, viewerId: string | null = null): Promise<Browse> {
    const { scope, games, makers } = await visible(ageBand, viewerId);
    const shown = games
      .filter(game => !scope?.muted.has(game.makerUserId))
      .sort((a, b) => b.liveSince.getTime() - a.liveSince.getTime() || a.slug.localeCompare(b.slug, "en"));
    const many = new Map<string, number>();
    for (const kind of shown.flatMap(game => game.kinds ?? [])) many.set(kind, (many.get(kind) ?? 0) + 1);
    const said: Record<string, string> = pickMakerWords(asked()).questions.kinds;
    return {
      games: shown.slice(0, BROWSE_MAX).map(game => tile(game, makers.get(game.makerUserId))),
      // With one game there is nothing to pick between.
      kinds:
        shown.length < 2
          ? []
          : [...many]
              .map(([kind, count]) => ({ word: said[kind] ?? kind, count }))
              .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, asked()))
              .map(({ word }) => word),
    };
  }

  /** The games and makers that match `query`. An empty search finds nothing. */
  async function find(query: string, ageBand: ListAge = null, viewerId: string | null = null): Promise<Found> {
    const bounded = query.slice(0, SEARCH_LONGEST);
    const wanted = plainWords(bounded);
    const result: Found = { games: [], makers: [], members: [], memberState: "none" };
    if (!wanted) return result;

    const { scope, games, makers } = await visible(ageBand, viewerId);

    const gamesBy = (match: typeof matchRank) =>
      games.flatMap(game => {
        const maker = makers.get(game.makerUserId);
        // A game's name counts first; its line and its maker's name find it too, after the games whose name matched.
        const byName = match(plainWords(game.name), wanted);
        const byLine = matchRank(plainWords(game.oneLine), wanted);
        const byMaker = maker && matchRank(plainWords(maker.name), wanted);
        const rank =
          byName ??
          (byLine !== null ? byLine + 3 : isKind(game.kinds, wanted) ? 6 : byMaker == null ? null : byMaker + 7);
        if (rank === null) return [];
        return [
          {
            rank,
            item: tile(game, maker),
          },
        ];
      });

    // An unlisted maker's address is the missing page, so they are no maker row and their address finds nothing; their
    // games still show, found by the maker's name too.
    const makersBy = (match: typeof matchRank) =>
      [...makers].flatMap(([id, maker]) => {
        if (scope?.muted.has(id) || !maker.listed) return [];
        const rank = best([
          match(plainWords(maker.name), wanted),
          match(plainWords(maker.handle), wanted.replace(/^@/, "")),
        ]);
        if (rank === null) return [];
        return [
          {
            rank,
            item: {
              id,
              handle: maker.handle,
              name: maker.name,
              photo: maker.photoKey === null ? null : deps.media(maker.photoKey),
              games: games.filter(game => game.makerUserId === id).length,
            },
          },
        ];
      });

    let foundGames = gamesBy(matchRank),
      foundMakers = makersBy(matchRank);
    // A slip is forgiven only when nothing has the words as they were typed. A game forgives none in its maker's name:
    // an unlisted maker's address is one slip from it.
    if (!foundGames.length && !foundMakers.length) {
      foundGames = gamesBy(nearMiss);
      foundMakers = makersBy(nearMiss);
    }
    result.games = inOrder(foundGames);
    const listed = inOrder(foundMakers);
    const followed =
      viewerId && listed.length
        ? await deps.followed?.(
            viewerId,
            listed.map(({ id }) => id),
          )
        : undefined;
    result.makers = listed.map(({ id, ...maker }) =>
      id === viewerId ? maker : { ...maker, following: followed?.has(id) ?? false },
    );
    const term = wanted.replace(/^@/, "");
    if (!deps.members || [...wanted].length < 2) return result;
    if (!viewerId) return { ...result, memberState: "signed-out" };

    // An accent-folded prefix can find an adult, but it is not a child's whole address.
    const address = bounded.trim().toLowerCase().replace(/^@/, "");
    const omit = result.makers.map(maker => maker.handle);
    const rows = await deps.members(viewerId, term, address, omit, [...(scope?.muted ?? [])]);
    if (!rows) return { ...result, memberState: "limited" };
    result.members = inOrder(
      rows.flatMap(({ handle, name, photoKey, adult, following }) => {
        if (omit.includes(handle)) return [];
        const exact = address === handle;
        if (!adult && !exact) return [];
        const rank = exact ? -1 : best([matchRank(plainWords(name), wanted), matchRank(handle, term)]);
        if (rank === null || rank > 1) return [];
        return [{ rank, item: { handle, name, following, photo: adult && photoKey ? deps.media(photoKey) : null } }];
      }),
    );
    if (result.members.length) result.memberState = "ready";
    return result;
  }

  return { find, browse };
}

export type Search = ReturnType<typeof createSearch>;
