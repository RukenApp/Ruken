import { canList, type ListAge } from "./list-age.ts";
import { ladderFolderOf } from "../games/games.ts";
import type { FeedRepository, Maker } from "./ports.ts";

// Search, from the feed's top bar: the games on the feed and the makers who made them, found by what a person types.
// A mute hides the maker row but leaves the game searchable. Apply both rules before ranking and truncation.

/** The most of each kind one search shows. */
export const SEARCH_MAX = 20;
/** The longest search that is read; anything past it is left off. */
export const SEARCH_LONGEST = 80;

type SearchDeps = Pick<FeedRepository, "liveGames" | "makersOf"> & {
  searchViewer?: () => Promise<string | null>;
  discovery?: (viewerId: string | null, ids: string[]) => Promise<{ allowed: Set<string>; muted: ReadonlySet<string> }>;
  media(key: string): string;
};

export interface FoundGame {
  slug: string;
  name: string;
  oneLine: string;
  /** Who made it, when they have a page. */
  maker: string | null;
  still: string;
}

export interface FoundMaker {
  handle: string;
  name: string;
  photo: string | null;
}

export interface Found {
  games: FoundGame[];
  makers: FoundMaker[];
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

/** The best of several ranks, or null when none matched. */
function best(ranks: (number | null)[]): number | null {
  const found = ranks.filter((rank) => rank !== null);
  return found.length === 0 ? null : Math.min(...found);
}

/** Matches first by how well, then by name, so the same search always gives the same order. */
function inOrder<T extends { name: string; slug: string } | { name: string; handle: string }>(matches: { rank: number; item: T }[]): T[] {
  const key = (item: T) => "slug" in item ? item.slug : item.handle;
  return matches
    .sort((a, b) => a.rank - b.rank || a.item.name.localeCompare(b.item.name, "en") || key(a.item).localeCompare(key(b.item), "en"))
    .slice(0, SEARCH_MAX)
    .map(({ item }) => item);
}

export function createSearch(deps: SearchDeps) {
  /** The games and makers that match `query`. An empty search finds nothing. */
  async function find(query: string, ageBand: ListAge = null, viewerId?: string | null): Promise<Found> {
    const wanted = plainWords(query.slice(0, SEARCH_LONGEST));
    if (wanted === "") return { games: [], makers: [] };

    const live = await deps.liveGames();
    const reader = viewerId === undefined ? await deps.searchViewer?.() ?? null : viewerId;
    const scope = await deps.discovery?.(reader, [...new Set(live.map(g => g.makerUserId))]);
    const games = live.flatMap((game) => {
      if (scope && !scope.allowed.has(game.makerUserId)) return [];
      if (!canList(game.ageRating, ageBand)) return [];
      const clip = [...game.clips.upright, ...game.clips.wide].find((item) => item.ladder.length > 0);
      return clip ? [{ ...game, clip }] : [];
    });
    const makers = games.length === 0 ? new Map<string, Maker>()
      : await deps.makersOf([...new Set(games.map((game) => game.makerUserId))]);

    const foundGames = games.flatMap((game) => {
      const maker = makers.get(game.makerUserId);
      // A game's name counts first; its line and its maker's name find it too, after the games whose name matched.
      const byName = matchRank(plainWords(game.name), wanted);
      const byLine = matchRank(plainWords(game.oneLine), wanted);
      const byMaker = maker && matchRank(plainWords(maker.name), wanted);
      const rank = byName ?? (byLine !== null ? byLine + 3 : byMaker == null ? null : byMaker + 6);
      if (rank === null) return [];
      return [
        {
          rank,
          item: {
            slug: game.slug,
            name: game.name,
            oneLine: game.oneLine,
            maker: maker?.name ?? null,
            still: deps.media(ladderFolderOf(game.clip.key) + "poster.jpg"),
          },
        },
      ];
    });

    // An unlisted maker's address is the missing page, so they are no maker row and their address finds nothing; their
    // games still show, found by the maker's name too.
    const foundMakers = [...makers].flatMap(([id, maker]) => {
      if (scope?.muted.has(id) || !maker.listed) return [];
      const rank = best([
        matchRank(plainWords(maker.name), wanted),
        matchRank(plainWords(maker.handle), wanted.replace(/^@/, "")),
      ]);
      if (rank === null) return [];
      return [
        {
          rank,
          item: {
            handle: maker.handle,
            name: maker.name,
            photo: maker.photoKey === null ? null : deps.media(maker.photoKey),
          },
        },
      ];
    });

    return { games: inOrder(foundGames), makers: inOrder(foundMakers) };
  }

  return { find };
}

export type Search = ReturnType<typeof createSearch>;
