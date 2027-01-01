import { hasUnseen, yourTurn } from "../sends/sends.ts";
import { followedAmong, followedMakerIds, marksOf, friendLikesOf, markCounts } from "../actions/actions.ts";
import { playingNow, pulseOpen } from "../play/play.ts";
export { earlyButtons } from "./repository.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";
import { canList, type ListAge } from "./list-age.ts";
import { createSearch } from "./search.ts";
import { systemClock } from "../../lib/clock.ts";
import { watched } from "../../lib/server/alarm.ts";
import type { Root } from "../../lib/server/root.ts";
import { readFeedPublic } from "./feed-public.ts";
import { media, type Ranker } from "./ports.ts";
import { feedPosts, type FileReader } from "./posts.ts";
import { isRankedPageOrBadCursor, type FeedNote } from "./ranker.ts";
import { feedRepository } from "./repository.ts";
import { createFeedService, InvalidRankerAnswer, type PlaysKept } from "./service.ts";

export type { FeedPage, FeedClip, FeedPost, ShownGame, ClipSource } from "./service.ts";

function rankerOf(root: Root): Ranker | null {
  const rpc = root.privateFeed();
  if (!rpc) return null;
  return {
    async page(request) {
      const answer = await rpc.page(request);
      if (!isRankedPageOrBadCursor(answer)) throw new InvalidRankerAnswer("Invalid ranker page");
      return answer;
    },
    async notes(request) {
      const answer = await rpc.notes(request);
      if (
        !answer ||
        typeof answer !== "object" ||
        Array.isArray(answer) ||
        !Object.values(answer).every(note => note === null || note === "few-plays" || note === "few-taps")
      )
        throw new InvalidRankerAnswer("Invalid ranker notes");
      return answer as Record<string, FeedNote>;
    },
    async health() {
      const answer = await rpc.health();
      if (answer !== "private" && answer !== "partial" && answer !== "defaults")
        throw new InvalidRankerAnswer("Invalid ranker health");
      return answer;
    },
  };
}

/** One for the whole server: a service lives as long as its request. */
const kept: PlaysKept = {};

/**
 * `reader`: whose browser gets the files of fan clips. A page that has no posts needs none. `personId`: who uses Ruken as the studio that reads.
 */
export function feedOf(
  root: Root & Parameters<typeof playingNow>[0] & { hides?: ReadonlySet<Hidden> },
  reader?: FileReader,
  personId?: string,
) {
  const friends = !isOff(root, "friends");
  return createFeedService({
    ...feedRepository(systemClock, () => pulseOpen(root), personId),
    // Nothing of a feature that is off is read for a clip.
    ...(isOff(root, "early") && { soonGames: async () => [] }),
    ...(friends && { hasUnseen, friendLikesOf }),
    yourTurn,
    followedAmong,
    followedMakerIds,
    marksOf,
    markCounts,
    playingNow: () => playingNow(root),
    posts: feedPosts(root, reader, systemClock),
    log: watched(root),
    clock: systemClock,
    kept,
    media,
    logMissing: true,
    privateRanker: () => rankerOf(root),
    windowDays: () => readFeedPublic(root.feedPublic, line => console.warn(line)).windowDays,
  });
}

export { askingOf, CROWD, readFeedPublic } from "./feed-public.ts";
export { SEARCH_LONGEST } from "./search.ts";

export function browseFeed(ageBand: ListAge = null, viewerId: string | null = null, personId?: string) {
  return createSearch({ ...feedRepository(undefined, undefined, personId), followed: followedAmong, media }).browse(
    ageBand,
    viewerId,
  );
}
/** What a search engine may list once anyone can join: every game that is out and not for adults alone, and its grown-up maker. */
export async function listedPlaces() {
  const rows = feedRepository(),
    games = (await rows.liveGames()).filter(game => canList(game.ageRating, null));
  return { games, makers: await rows.grownMakers(games.map(game => game.makerUserId)) };
}

export function searchFeed(
  query: string,
  ageBand: ListAge = null,
  viewerId: string | null = null,
  hides: ReadonlySet<Hidden> = new Set(),
  personId?: string,
) {
  const members = hides.has("friends") ? { members: null } : {};
  return createSearch({
    ...feedRepository(undefined, undefined, personId),
    ...members,
    followed: followedAmong,
    media,
  }).find(query, ageBand, viewerId);
}
