import { canList, type ListAge } from "./list-age.ts";
import { chicagoDayOf, type Clock } from "../../lib/clock.ts";
import type {
  Counts,
  EncodedClip,
  FeedPosts,
  FeedReader,
  FeedRepository,
  ListedGame,
  Maker,
  PlayDayRow,
  PostInfo,
  PostView,
} from "./ports.ts";
import { realClock, type Clock as Timer } from "../../lib/machines/budget.ts";
import { CROWD, FEED_PUBLIC_DEFAULTS, type Asking } from "./feed-public.ts";
import { openRanker } from "./public-ranker.ts";
import {
  FEED_MAX,
  isRankedPageOrBadCursor,
  type FeedFacts,
  type FeedPlays,
  type RankedPage,
  type Ranker,
  type RankRequest,
  type Viewer,
} from "./ranker.ts";

export { FEED_MAX };
export { MORE_AT_LEAST } from "./public-ranker.ts";

// What the feed shows, in order. The order comes from a ranker (ranker.ts); this file reads what a ranker may see,
// picks the ranker, and turns its answer into clips. It is built from what it needs (the neighbours as plain functions)
// so a test hands it stand-ins and no database.

/** How far back a game's plays are read for the ranker. */
const PLAYED_DAYS = 7;
/**
 * How long one play read is used for (learned spec A10): every page in the same five minutes, for the same window, is handed
 * the same rows of the games it may show. Someone's own rows are read anew while the feed learns from them, so a reset shows
 * at once. In every other page what they turned off is gone when the five minutes are.
 */
export const PLAYS_KEPT_MS = 5 * 60 * 1000;
/** More rows than this aren't kept: one Worker has 128 MB for everybody. */
const MOST_KEPT = 50_000;

/**
 * What was counted of everyone's play, kept between requests: counting it reads every play of a week. Only finished answers are
 * kept, never a read that is still going, since a Worker's requests can't wait on each other's.
 */
export interface PlaysKept {
  beats?: { key: string; byGame: ReadonlyMap<string, number> };
  /** `games`: which ones the rows were read for, so one of them with no row had no play. */
  days?: { key: string; games: ReadonlySet<string>; rows: readonly PlayDayRow[] };
}

/** How long the private ranker has to answer before the open one answers instead. */
export const PRIVATE_WAIT_MS = 800;
/**
 * Every address the feed hands out says which ranker made it: `p.` the private one, `o.` the open one. A ranker is only
 * ever given back its own addresses.
 */
const PRIVATE_PREFIX = "p.";
const OPEN_PREFIX = "o.";
/** A private address whose page starts where the person is caught up: the page before ended right at that point. */
const CAUGHT_UP_PREFIX = "pc.";

/** Where a page goes on, and which ranker made its address. */
interface Cursor {
  made: "private" | "open";
  rest: string;
  caughtUp?: true;
}
/**
 * Where "You're all caught up" goes: the first clip shown at or after the ranker's point, or this page's first when the page
 * before ended right at it. With nothing shown from there on, it goes on to the next page's first clip.
 */
function caughtUpOn(ranked: RankedPage, shown: ReadonlySet<string>, prefix: string, cursor: Cursor | null) {
  const from = cursor?.caughtUp && prefix === PRIVATE_PREFIX ? 0 : ranked.caughtUpAt,
    caughtUp = from === null ? undefined : ranked.items.slice(from).find(item => shown.has(item.key))?.key,
    carryOn = from !== null && caughtUp === undefined && prefix === PRIVATE_PREFIX;
  return { caughtUp, next: ranked.next === null ? null : (carryOn ? CAUGHT_UP_PREFIX : prefix) + ranked.next };
}

/** Whether these clips are of the feed's one game, and that game has one clip. The screen repeats it by itself and asks for no more. */
function isAllThereIs([only, another]: readonly ListedGame[], clips: readonly FeedClip[]): boolean {
  if (!only || another || Math.max(only.clips.upright.length, only.clips.wide.length) > 1) return false;
  return clips.every(({ slug }) => slug === only.slug);
}

/** Reads a page's address. Nothing for one the feed did not make. */
function readCursor(after: string): Cursor | undefined {
  const rest = (prefix: string) => (after.startsWith(prefix) ? after.slice(prefix.length) : "");
  if (rest(CAUGHT_UP_PREFIX)) return { made: "private", rest: rest(CAUGHT_UP_PREFIX), caughtUp: true };
  if (rest(PRIVATE_PREFIX)) return { made: "private", rest: rest(PRIVATE_PREFIX) };
  return rest(OPEN_PREFIX) ? { made: "open", rest: rest(OPEN_PREFIX) } : undefined;
}

interface ClipMarks extends Counts {
  liked: boolean;
  saved: boolean;
  reposted: boolean;
}
interface FriendLikes {
  faces: { name: string; photoKey: string | null }[];
  more: number;
}

export interface FeedServiceDeps
  extends
    Pick<FeedRepository, "liveGames" | "memberBeatsByGame" | "makersOf">,
    Partial<
      Pick<
        FeedRepository,
        "soonGames" | "playDays" | "liveGameBySlug" | "liveGamesBySlug" | "unpausedAmong" | "markCounts"
      >
    > {
  discovery?: (viewerId: string | null, ids: string[]) => Promise<{ allowed: Set<string>; muted: ReadonlySet<string> }>;
  clock: Clock;
  /** Left out, it is kept as long as this service. */
  kept?: PlaysKept;
  hasUnseen?(viewerId: string, gameIds: string[]): Promise<boolean>;
  yourTurn?(viewerId: string): Promise<{ gameId: string; unseen: boolean; senders: FriendLikes["faces"] }[]>;
  timer?: Timer;
  windowDays?: () => number;
  /** Also report an unavailable binding when resuming a private cursor (V1 resumed quietly). */
  logMissing?: boolean;
  /** Which of these makers' accounts a person follows; left out, nobody follows anyone. */
  followedAmong?(followerId: string, makerIds: readonly string[]): Promise<Set<string>>;
  /** Every maker account a person follows, newest follow first; left out, nobody follows anyone. */
  followedMakerIds?(followerId: string): Promise<string[]>;
  /** The whole address of a file in the bucket, from its key. */
  media(key: string): string;
  /** What each game's clip shows of likes, saves and reposts for this viewer (null when signed out); left out, none. */
  marksOf?(
    viewerId: string | null,
    games: readonly { id: string; makerUserId: string }[],
  ): Promise<Map<string, ClipMarks>>;
  /** The viewer's friends who liked each of these games (none when signed out); left out, nobody. */
  friendLikesOf?(viewerId: string | null, gameIds: readonly string[]): Promise<Map<string, FriendLikes>>;
  /**
   * How many are playing now. It is called as a page begins, and what it answers is called when the page is ready: it gives the number of
   * each game that shows one, and never waits. Left out, no clip has a number.
   */
  playingNow?: () => (games: { id: string; on: boolean }[]) => ReadonlyMap<string, number>;
  /** What creators post. Left out or null while none of it is open, and then no answer says that there could be any. */
  posts?: FeedPosts | null;
  /** The private ranker, when this app has one bound; left out or null, the open ranker answers every page. */
  privateRanker?: () => Ranker | null;
  /** The open ranker; left out, the feed's own (public-ranker.ts). */
  openRanker?: Ranker;
  /**
   * Notes that a person is being asked "Good pick?" about a game; false when they were asked before, and the card is
   * then left out. Left out, nobody is asked.
   */
  asking?: (userId: string, gameId: string) => Promise<boolean>;
  /** Where a line goes when the private ranker did not answer; left out, the Worker's log. */
  log?: (line: string) => void;
}

/**
 * One game's clip as the feed screen needs it: whole addresses, and who made it when they have a page. `key` is its own
 * in the whole feed, because the feed goes round and shows a game again.
 */
export interface ClipSource {
  contained?: boolean;
  poster: string;
  files: { size: number; url: string }[];
}

export interface FeedClip {
  post?: PostInfo;
  gameId?: string;
  senders?: { name: string; photo: string | null }[];
  playtestBadge?: boolean;
  soon?: true;
  earlyPlay?: "play" | "startPlaytesting" | "playtest";
  wishlisted?: boolean;
  /** How many are playing it now, rounded down. Not there at all where no number shows. */
  playing?: number;
  id: string;
  key: string;
  slug: string;
  name: string;
  oneLine: string;
  upright: ClipSource | null;
  wide: ClipSource | null;
  /**
   * `following` and `mine` are about the person the page was made for: whether they follow this maker, and whether the
   * game is their own (they cannot follow themselves). Both are false for someone signed out.
   */
  maker: {
    handle: string;
    name: string;
    photo: string | null;
    /** False for a page sign-up made: its address is the missing page, so the name is words, not a link. */
    listed: boolean;
    following: boolean;
    mine: boolean;
  } | null;
  /** The like count and what the viewer pressed. */
  marks: ClipMarks;
  /** The viewer's friends who liked the game: up to three faces, newest like first, and how many more. */
  friends: { faces: { name: string; photo: string | null }[]; more: number };
}

/**
 * A creator's post: the clip of its game, with the post's own file and marks, and whose it is. It goes after the clip whose key is `after`, or
 * first when that is null. On postsPage, after is the game id. Those after one clip come in the order they are in.
 */
export interface FeedPost extends FeedClip {
  after: string | null;
  post: PostInfo;
}

/** What `shown` answers. It reads no marks and no friends, so it gives neither. */
export type ShownGame = Omit<FeedClip, "marks" | "friends">;

/**
 * A page of the feed, and the address of the one after it. That is null when there is nothing else to ask for: no game is
 * live, or this is all there is, which the screen then shows again by itself (`goRound` in item-list.ts). `caughtUp` is the clip
 * "You're all caught up" goes on, there only when the ranker said where the person is caught up: the first clip shown at
 * or after that point, since a game the ranker named may be left out, or the next page's first when this page has none. `ask` is the Good pick card: shown on the clip `key`, about the game `slug`; only a person the
 * feed learns from is asked, and only once about a game.
 */
export interface FeedPage {
  unseen?: boolean;
  clips: FeedClip[];
  next: string | null;
  caughtUp?: string;
  ask?: { key: string; slug: string; name: string };
  /** What creators posted. The ranker's own page is in `clips`, the same with posts and without. */
  posts?: FeedPost[];
  /** Only on a first page of Fresh, which comes without posts: there may be some, and they are asked for with this and the page's games. */
  postsSeed?: string;
}

/**
 * The play rows as the ranker is sent them (FeedPlays): plain numbers, and each person a number that means nothing
 * outside this request, the viewer 0 and everyone else from 1 in order of their ids.
 */
export function packPlays(
  rows: readonly PlayDayRow[],
  gameIds: readonly string[],
  viewerId: string | null,
  since: number,
  asOf: number,
): FeedPlays {
  const gameAt = new Map(gameIds.map((id, index) => [id, index]));
  const others = [...new Set(rows.map(row => row.userId))].filter(id => id !== viewerId).sort();
  const personAt = new Map(others.map((id, index) => [id, index + 1]));
  if (viewerId !== null) personAt.set(viewerId, 0);
  const today = Date.parse(chicagoDayOf(asOf));
  const packed: number[] = [];
  for (const row of rows) {
    const game = gameAt.get(row.gameId);
    const person = personAt.get(row.userId);
    if (game === undefined || person === undefined) continue;
    const age = Math.round((today - Date.parse(row.day)) / 86_400_000);
    packed.push(game, person, age, row.beats, row.basis === "member" ? 1 : 0);
  }
  return { since, rows: packed };
}

/** A clip's marks when none were read for it. */
const NO_MARKS: ClipMarks = { likes: 0, saves: 0, reposts: 0, liked: false, saved: false, reposted: false };
/** A clip no friend of the viewer liked. */
const NO_FRIENDS: FriendLikes = { faces: [], more: 0 };

/** Which ranker answers the feed, and what it says of its own settings. */
export interface FeedHealth {
  ranker: "private" | "open";
  health: "private" | "partial" | "defaults";
}

const isHealth = (value: unknown): value is FeedHealth["health"] =>
  value === "private" || value === "partial" || value === "defaults";

/** Why the private ranker's answer was not used. Never the viewer or anything they did. */
type Miss = "threw" | "slow" | "bad answer";

/** The RPC adapter rejects malformed replies before exposing them as typed results. */
export class InvalidRankerAnswer extends Error {}

export function createFeedService(deps: FeedServiceDeps) {
  const timers = deps.timer ?? realClock;
  const open = deps.openRanker ?? openRanker;
  const privateRanker = deps.privateRanker ?? (() => null);
  const log =
    deps.log ??
    ((line: string) => {
      console.warn(line);
    });

  const kept = deps.kept ?? {};
  const spanOf = (since: number, nowMs: number) =>
    `${String(Math.floor(nowMs / PLAYS_KEPT_MS))}~${String(since - nowMs)}`;

  /** The play rows for this window and these games, everyone's read once in each PLAYS_KEPT_MS and the viewer's own each time. */
  async function playRows(
    read: NonNullable<FeedServiceDeps["playDays"]>,
    since: number,
    nowMs: number,
    gameIds: readonly string[],
    viewerId: string | null,
  ): Promise<readonly PlayDayRow[]> {
    const key = spanOf(since, nowMs),
      days = kept.days?.key === key ? kept.days : undefined,
      mine = new Set(gameIds),
      theirs = (rows: readonly PlayDayRow[]) => rows.filter(row => mine.has(row.gameId));
    if (days && gameIds.every(id => days.games.has(id))) {
      if (viewerId === null) return theirs(days.rows);
      const own = await read(new Date(since), new Date(nowMs), gameIds, viewerId);
      return [...theirs(days.rows).filter(row => row.userId !== viewerId), ...own];
    }
    // Two people may be shown different games, so what is kept grows to hold both, and they don't read it anew in turns.
    const games = new Set([...(days?.games ?? []), ...gameIds]);
    const rows = await read(new Date(since), new Date(nowMs), [...games]);
    if (rows.length <= MOST_KEPT) kept.days = { key, games, rows };
    return theirs(rows);
  }

  /** How much each game was played by members in the last week, counted once in each PLAYS_KEPT_MS. */
  async function beatsBy(nowMs: number): Promise<ReadonlyMap<string, number>> {
    const since = playedSince(nowMs),
      key = spanOf(since, nowMs);
    if (kept.beats?.key === key) return kept.beats.byGame;
    const byGame = await deps.memberBeatsByGame(new Date(since), new Date(nowMs));
    kept.beats = { key, byGame };
    return byGame;
  }

  /** What a call to the private ranker answered within PRIVATE_WAIT_MS, or why it did not. */
  async function within(call: () => Promise<unknown>): Promise<{ answer: unknown } | "slow" | "threw"> {
    let timer: unknown;
    const slow = new Promise<"slow">(resolve => {
      timer = timers.setTimeout(() => {
        resolve("slow");
      }, PRIVATE_WAIT_MS);
    });
    try {
      return await Promise.race([call().then(answer => ({ answer })), slow]);
    } catch (error) {
      if (error instanceof InvalidRankerAnswer) return { answer: undefined };
      return "threw";
    } finally {
      timers.clearTimeout(timer);
    }
  }

  /** The private ranker's page, or why there is none. Its answer is checked before anything is built from it. */
  async function askPrivate(ranker: Ranker, request: RankRequest): Promise<RankedPage | "bad-cursor" | Miss> {
    const result = await within(() => ranker.page(request));
    if (result === "slow" || result === "threw") return result;
    return isRankedPageOrBadCursor(result.answer) ? result.answer : "bad answer";
  }

  /**
   * Which ranker the feed is using now, and what that ranker says of its own settings: what /healthz/feed answers, so a
   * check on the live site can see the private ranker answering, or the open order standing in for it.
   */
  async function health(): Promise<FeedHealth> {
    const bound = privateRanker();
    if (bound !== null) {
      const result = await within(() => bound.health());
      if (result !== "slow" && result !== "threw" && isHealth(result.answer))
        return { ranker: "private", health: result.answer };
      log(
        `feed: the private ranker did not answer its health (${result === "slow" || result === "threw" ? result : "bad answer"}).`,
      );
    }
    return { ranker: "open", health: await open.health() };
  }

  /** The game with only the clips whose sizes are made. */
  function ready(game: ListedGame): ListedGame {
    const made = (clip: EncodedClip) => clip.ladder.length > 0;
    return { ...game, clips: { upright: game.clips.upright.filter(made), wide: game.clips.wide.filter(made) } };
  }

  function offered(listed: ListedGame, ageBand: ListAge): ListedGame[] {
    if (!canList(listed.ageRating, ageBand)) return [];
    const game = ready(listed);
    return game.clips.upright.length || game.clips.wide.length ? [game] : [];
  }

  async function candidates(ageBand: ListAge, viewerId?: string | null) {
    const [live, soon] = await Promise.all([deps.liveGames(), deps.soonGames?.() ?? []]);
    const all = [...live, ...soon].flatMap(game => offered(game, ageBand));
    const scope =
      viewerId === undefined ? null : await deps.discovery?.(viewerId, [...new Set(all.map(g => g.makerUserId))]);
    return {
      games: scope ? all.filter(g => scope.allowed.has(g.makerUserId) && !scope.muted.has(g.makerUserId)) : all,
      all,
      upcoming: new Set(soon.map(game => game.id)),
    };
  }

  /** Puts how many are playing on the clips whose game shows it, and nothing on the others. */
  function withPlaying(
    page: FeedPage,
    games: readonly ListedGame[],
    now: ReturnType<NonNullable<FeedServiceDeps["playingNow"]>> | undefined,
  ): FeedPage {
    const numbers = now?.(games.map(({ id, pulse }) => ({ id, on: !!pulse })));
    for (const clip of [...page.clips, ...(page.posts ?? [])]) {
      const people = clip.gameId && numbers?.get(clip.gameId);
      if (people) clip.playing = people;
    }
    return page;
  }

  const readerOf = (userId: string, ageBand: ListAge) =>
    ({ userId, ageBand: ageBand ?? "under16" }) satisfies FeedReader;

  /** Posts, or none when they can't be read: the feed goes on without them. */
  async function orNone<T>(read: (posts: FeedPosts) => Promise<T[]>): Promise<T[]> {
    try {
      return deps.posts ? await read(deps.posts) : [];
    } catch (error) {
      log(
        `feed: the posts could not be read (${error instanceof Error ? error.name : "unknown"}); the page went without them.`,
      );
      return [];
    }
  }

  function postOf(
    key: string,
    after: string | null,
    { post, marks, file }: PostView,
    game: ListedGame,
    maker: Maker | undefined,
    following: boolean,
    viewerId: string | null,
  ): FeedPost {
    const clip = clipOf(key, 0, game, maker, following, viewerId, new Map([[game.id, marks]]), new Map()),
      own = file && { poster: file.poster, files: file.files };
    return {
      ...clip,
      id: "post." + post.id,
      after,
      post,
      ...(own &&
        file && {
          upright: { ...(file.wide && { contained: true }), ...own },
          wide: { ...(!file.wide && { contained: true }), ...own },
        }),
    };
  }

  // Both the dot and the tab use the full eligible catalogue, independent of the ranked page.
  async function incoming(viewerId: string, games: ListedGame[]) {
    const byId = new Map(games.map(game => [game.id, game]));
    const rows = (await deps.yourTurn?.(viewerId)) ?? [];
    return rows.flatMap(({ gameId, senders, unseen }) => {
      const game = byId.get(gameId);
      return game ? [{ game, senders, unseen }] : [];
    });
  }

  async function yourTurnPage(viewerId: string, ageBand: ListAge = null): Promise<FeedPage> {
    const playing = deps.playingNow?.();
    const { games, upcoming } = await candidates(ageBand);
    const rows = await incoming(viewerId, games);
    if (!rows.length) return { clips: [], next: null };
    const shown = rows.map(row => row.game);
    const ids = [...new Set(shown.map(game => game.makerUserId))];
    const [makers, followed, marks, friends] = await Promise.all([
      deps.makersOf(ids),
      deps.followedAmong?.(viewerId, ids),
      marksFor(viewerId, shown),
      friendLikesOf(viewerId, shown),
    ]);
    return withPlaying(
      {
        unseen: rows.some(row => row.unseen),
        next: null,
        clips: rows.map(({ game, senders }) => ({
          ...clipOf(
            `sent-${game.publicId}`,
            0,
            game,
            makers.get(game.makerUserId),
            !!followed?.has(game.makerUserId),
            viewerId,
            marks,
            friends,
            upcoming.has(game.id),
          ),
          senders: senders
            .slice(0, 3)
            .map(({ name, photoKey }) => ({ name, photo: photoKey ? deps.media(photoKey) : null })),
        })),
      },
      shown,
      playing,
    );
  }

  async function marksFor(viewer: string | null, games: ListedGame[]) {
    if (games.length === 0) return new Map();
    if (deps.marksOf) return deps.marksOf(viewer, games);
    const counts = await deps.markCounts?.(games.map(game => game.id));
    const marks = new Map<string, ClipMarks>();
    for (const [id, row] of counts ?? []) marks.set(id, { ...NO_MARKS, ...row });
    return marks;
  }

  const playedSince = (nowMs: number) => nowMs - PLAYED_DAYS * 24 * 60 * 60 * 1000;

  function factsFor(games: ListedGame[], nowMs: number, beats: ReadonlyMap<string, number>): FeedFacts {
    return {
      games: games.map(game => ({
        id: game.id,
        slug: game.slug,
        makerId: game.makerUserId,
        liveSince: game.liveSince.getTime(),
        ageRating: game.ageRating,
        slots: Math.max(game.clips.upright.length, game.clips.wide.length),
      })),
      memberBeats: Object.fromEntries(beats),
      memberBeatsSince: playedSince(nowMs),
    };
  }

  async function clipHint(gameId: string) {
    const bound = privateRanker();
    if (!bound) return false;
    const asOf = deps.clock.epochMs();
    const games = (await deps.liveGames()).filter(game => game.id === gameId);
    if (!games.length) return false;
    const facts = factsFor(games, asOf, await beatsBy(asOf));
    const result = await within(() => bound.notes({ asOf, facts, gameIds: [gameId] }));
    if (typeof result !== "object" || !result.answer || typeof result.answer !== "object") return false;
    return Reflect.get(result.answer, gameId) === "few-taps";
  }

  /**
   * A page of the feed: with `after` null, the first; otherwise the page at that address, or null for an address the
   * feed did not make. An address made by a ranker that is not answering now gives a fresh first page. A game rated 18+
   * is left out: the rules for who may see one are not built, and a clip that plays by itself in front of anyone must
   * not be one. `viewerId` is the signed-in person the page is for, whatever the ranker is told: it only marks which
   * makers they follow.
   */
  async function page(after: null, asking?: Asking, viewerId?: string | null, ageBand?: ListAge): Promise<FeedPage>;
  async function page(
    after: string,
    asking?: Asking,
    viewerId?: string | null,
    ageBand?: ListAge,
  ): Promise<FeedPage | null>;
  async function page(
    after: string | null,
    asking: Asking = CROWD,
    viewerId: string | null = null,
    ageBand: ListAge = null,
  ): Promise<FeedPage | null> {
    return makePage(after, asking, viewerId, ageBand);
  }

  /** Who played what, for the private ranker alone. A read that fails gives this page the open order. */
  async function playsFor(facts: FeedFacts, asking: Asking, nowMs: number): Promise<FeedPlays | undefined | "failed"> {
    if (deps.playDays === undefined) return undefined;
    const since = nowMs - (deps.windowDays?.() ?? FEED_PUBLIC_DEFAULTS.windowDays) * 24 * 60 * 60 * 1000;
    const gameIds = facts.games.map(game => game.id);
    try {
      const viewerId = asking.kind === "full" ? asking.id : null,
        rows = await playRows(deps.playDays, since, nowMs, gameIds, viewerId);
      return packPlays(rows, gameIds, viewerId, since, nowMs);
    } catch {
      log("feed: the play read failed; the open order was used.");
      return "failed";
    }
  }

  /** The games in the private ranker's order, or in the open one when it is missing or doesn't answer. */
  async function rankedBy(request: Omit<RankRequest, "after">, cursor: Cursor | null, asking: Asking) {
    const bound = privateRanker(),
      at = (made: Cursor["made"]) => (cursor?.made === made ? cursor.rest : null);
    // An open address goes on in the open order, so a lasting outage still scrolls. A private one is from before, and starts
    // the feed again.
    const inOpenOrder = async () => ({
      ranked: await open.page({ ...request, after: at("open") }),
      prefix: OPEN_PREFIX,
    });
    if (bound === null) {
      if (deps.logMissing || cursor?.made !== "private")
        log("feed: the private ranker is missing; the open order was used.");
      return inOpenOrder();
    }
    const plays = await playsFor(request.facts, asking, request.asOf);
    if (plays === "failed") return inOpenOrder();
    const facts = plays ? { ...request.facts, plays } : request.facts;
    // An open address is from while the private ranker was not answering: it starts the private feed again.
    const answer = await askPrivate(bound, { ...request, facts, after: at("private") });
    if (answer !== "slow" && answer !== "threw" && answer !== "bad answer")
      return { ranked: answer, prefix: PRIVATE_PREFIX };
    log(`feed: the private ranker did not answer (${answer}); the open order was used.`);
    return inOpenOrder();
  }

  /** The clip the ranker wants to ask this person about, when it shows on this page and they may be asked. */
  async function askOn(
    { ask, items }: RankedPage,
    asking: Asking,
    byId: ReadonlyMap<string, ListedGame>,
    shown: ReadonlySet<string>,
  ): Promise<FeedPage["ask"]> {
    if (ask === null || asking.kind !== "full" || deps.asking === undefined) return undefined;
    const asked = byId.get(ask.gameId),
      key = items[ask.index]?.key;
    if (asked === undefined || key === undefined || !shown.has(key)) return undefined;
    return (await deps.asking(asking.id, asked.id)) ? { key, slug: asked.slug, name: asked.name } : undefined;
  }

  /** Whether someone sent this person a game they haven't seen. */
  const unseenOf = (viewerId: string | null, games: ListedGame[]) =>
    viewerId
      ? deps.hasUnseen?.(
          viewerId,
          games.map(game => game.id),
        )
      : false;

  /** The creators' posts that go between these clips. */
  const postsOn = (
    seed: string,
    shown: { key: string; game: ListedGame }[],
    viewerId: string | null,
    ageBand: ListAge,
  ) =>
    orNone(posts =>
      posts.forPage(
        viewerId === null ? null : readerOf(viewerId, ageBand),
        seed,
        shown.map(({ key, game }) => ({ key, gameId: game.id })),
      ),
    );

  /** `lead` is a live game that goes on top, wherever the ranker put it; a page for one that isn't live is null. */
  async function makePage(
    after: string | null,
    asking: Asking,
    viewerId: string | null,
    ageBand: ListAge,
    lead?: string,
  ): Promise<FeedPage | null> {
    const cursor = after === null ? null : readCursor(after);
    if (cursor === undefined) return null;

    const playing = deps.playingNow?.();
    const nowMs = deps.clock.epochMs();
    const [{ games, upcoming, all }, beats, found] = await Promise.all([
      candidates(ageBand, viewerId),
      beatsBy(nowMs),
      lead === undefined ? null : deps.liveGameBySlug?.(lead),
    ]);
    const top = found ? offered(found, ageBand)[0] : undefined;
    if (lead !== undefined && !top) return null;

    const facts = factsFor(games, nowMs, beats);
    const seed = chicagoDayOf(nowMs);
    const viewer: Viewer = asking.kind === "crowd" ? { kind: "crowd", seed } : { kind: "full", seed, id: asking.id };
    const request = { v: 1, viewer, asOf: nowMs, facts } as const;
    const { ranked, prefix } = await rankedBy(request, cursor, asking);
    if (ranked === "bad-cursor") return null;

    // A ranker may name a game that is no longer live (or one this viewer may not see): it is left out.
    const byId = new Map(games.map(game => [game.id, game]));
    const shown = ranked.items.flatMap(item => {
      const game = byId.get(item.gameId);
      // The open ranker's stable key starts with the round. Private pages choose their own slot.
      const round = prefix === OPEN_PREFIX && open === openRanker ? Number(item.key.split("~", 1)[0]) : item.slot;
      return game === undefined ? [] : [{ key: item.key, slot: round, game }];
    });
    const shownGames = [
      ...new Map([...shown.map(({ game }) => game), ...(top ? [top] : [])].map(game => [game.id, game])).values(),
    ];
    const makerIds = [...new Set(shownGames.map(game => game.makerUserId))];
    const [makers, marks, friends, followed, unseen, placed] = await Promise.all([
      shownGames.length === 0 ? new Map<string, Maker>() : deps.makersOf(makerIds),
      marksFor(viewerId, shownGames),
      friendLikesOf(viewerId, shownGames),
      viewerId === null || makerIds.length === 0 ? undefined : deps.followedAmong?.(viewerId, makerIds),
      after === null && unseenOf(viewerId, all),
      after === null ? [] : postsOn(`${seed}~${after}`, shown, viewerId, ageBand),
    ]);
    const shownKeys = new Set(shown.map(({ key }) => key)),
      { caughtUp, next } = caughtUpOn(ranked, shownKeys, prefix, cursor);
    const follows = ({ makerUserId }: ListedGame) => !!followed?.has(makerUserId);
    const clip = (key: string, slot: number, game: ListedGame, soon?: boolean) =>
      clipOf(key, slot, game, makers.get(game.makerUserId), follows(game), viewerId, marks, friends, soon);
    const result: FeedPage = {
      next,
      clips: shown.map(({ key, slot, game }) => clip(key, slot, game, upcoming.has(game.id))),
    };
    if (top) {
      const { id } = selection(top, 0);
      const head = result.clips.find(clip => clip.id === id) ?? clip(`slug~${top.slug}`, 0, top);
      result.clips = [head, ...result.clips.filter(clip => clip.id !== id)];
    }
    const posts = placed.flatMap(({ key, after, view }) => {
      const game = byId.get(view.gameId);
      return game ? [postOf(key, after, view, game, makers.get(game.makerUserId), follows(game), viewerId)] : [];
    });
    if (posts.length) result.posts = posts;
    if (!posts.length && isAllThereIs(games, result.clips)) {
      result.clips = result.clips.slice(0, 1);
      result.next = null;
    }
    if (after === null && deps.posts) result.postsSeed = seed;
    if (unseen) result.unseen = true;
    if (caughtUp !== undefined && result.next !== null) result.caughtUp = caughtUp;
    const ask = await askOn(ranked, asking, byId, shownKeys);
    if (ask) result.ask = ask;
    return withPlaying(result, shownGames, playing);
  }

  /**
   * The posts for a first page that is on a screen, by its seed and its games in the order they show there, and nothing else. `after` is the game
   * whose clip each goes after. Null for what no page has. Whoever asks can write any list: each place in it counts, and nothing says which of
   * its games they aren't shown.
   */
  async function postsPage(
    seed: string,
    gameIds: readonly string[],
    viewerId: string | null = null,
    ageBand: ListAge = null,
  ): Promise<FeedPage | null> {
    // The game of a shared link can be on top of a full page.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(seed) || gameIds.length > FEED_MAX + 1 || gameIds.some(id => !id || id.length > 64))
      return null;
    const { posts } = deps,
      page: FeedPage = { clips: [], next: null };
    if (!posts) return page;
    const playing = deps.playingNow?.(),
      byId = new Map((await candidates(ageBand, viewerId)).games.map(game => [game.id, game]));
    const placed = (
      await orNone(port =>
        port.forPage(
          viewerId === null ? null : readerOf(viewerId, ageBand),
          seed,
          gameIds.map(id => ({ key: id, gameId: byId.has(id) ? id : null })),
        ),
      )
    )
      // A game that is there twice doesn't say after which of its clips.
      .filter(({ after }) => gameIds.indexOf(after) === gameIds.lastIndexOf(after));
    if (!placed.length) return page;
    const games = [...new Set(placed.map(({ view }) => byId.get(view.gameId)!))],
      makerIds = [...new Set(games.map(game => game.makerUserId))];
    const [makers, followed] = await Promise.all([
      deps.makersOf(makerIds),
      viewerId === null ? undefined : deps.followedAmong?.(viewerId, makerIds),
    ]);
    page.posts = placed.map(({ key, after, view }) => {
      const game = byId.get(view.gameId)!;
      return postOf(key, after, view, game, makers.get(game.makerUserId), !!followed?.has(game.makerUserId), viewerId);
    });
    return withPlaying(page, games, playing);
  }

  /**
   * The Followed tab: every live game by the makers a person follows, the maker they followed last first and each
   * maker's newest game first, all on one page (a person follows a few makers, not the whole of Ruken), so it ends.
   * `following` is how many makers they follow (0 says so on the screen), so the screen can say so; no game of theirs live is an empty page.
   */
  async function followedPage(
    viewerId: string,
    ageBand: ListAge = null,
  ): Promise<{ following: number; page: FeedPage }> {
    const playing = deps.playingNow?.();
    const [makerIds, { games: offeredGames, upcoming, all }] = await Promise.all([
      deps.followedMakerIds?.(viewerId) ?? [],
      candidates(ageBand, viewerId),
    ]);
    const order = new Map(makerIds.map((id, index) => [id, index]));
    const [unseen, views] = await Promise.all([
      deps.hasUnseen?.(
        viewerId,
        all.map(game => game.id),
      ),
      makerIds.length ? orNone(posts => posts.ofPeople(readerOf(viewerId, ageBand), makerIds)) : [],
    ]);
    const byId = new Map(offeredGames.map(game => [game.id, game]));
    const posted = views.flatMap(view => {
      const game = byId.get(view.gameId);
      return game ? [{ view, game }] : [];
    });
    const games = offeredGames
      .filter(game => order.has(game.makerUserId))
      .sort(
        (a, b) =>
          (order.get(a.makerUserId) ?? 0) - (order.get(b.makerUserId) ?? 0) ||
          b.liveSince.getTime() - a.liveSince.getTime() ||
          a.slug.localeCompare(b.slug, "en"),
      );
    const about = [...new Set([...games, ...posted.map(({ game }) => game)])];
    const [makers, marks, friends] =
      about.length === 0
        ? [new Map<string, Maker>(), new Map<string, ClipMarks>(), new Map<string, FriendLikes>()]
        : await Promise.all([
            deps.makersOf([...new Set(about.map(game => game.makerUserId))]),
            marksFor(viewerId, games),
            friendLikesOf(viewerId, games),
          ]);
    return {
      following: makerIds.length,
      page: withPlaying(
        {
          ...(unseen && { unseen }),
          next: null,
          clips: games.map(game =>
            clipOf(
              `followed-${game.publicId}`,
              0,
              game,
              makers.get(game.makerUserId),
              true,
              viewerId,
              marks,
              friends,
              upcoming.has(game.id),
            ),
          ),
          // One after each game, the newest first, and the rest after the last.
          ...(posted.length > 0 && {
            posts: posted.map(({ view, game }, at) => {
              const beside = games[Math.min(at, games.length - 1)],
                after = beside ? `followed-${beside.publicId}` : null;
              return postOf(
                `c.${view.post.id}~${after ?? ""}`,
                after,
                view,
                game,
                makers.get(game.makerUserId),
                order.has(game.makerUserId),
                viewerId,
              );
            }),
          }),
        },
        about,
        playing,
      ),
    };
  }

  function source(clip: EncodedClip | undefined, contained: boolean): ClipSource | null {
    if (!clip) return null;
    const split = clip.key.lastIndexOf("/");
    const folder = clip.key.slice(0, split) + "/mp4/" + clip.key.slice(split + 1, clip.key.lastIndexOf("."));
    return {
      ...(contained && { contained }),
      poster: deps.media(`${folder}/poster.jpg`),
      files: [...clip.ladder]
        .sort((a, b) => a - b)
        .map(size => ({
          size,
          url: deps.media(`${folder}/${size}.mp4`),
        })),
    };
  }

  function selection(game: ListedGame, slot: number) {
    const pick = (clips: EncodedClip[]) => (clips.length ? clips[slot % clips.length] : undefined);
    const upright = pick(game.clips.upright);
    const wide = pick(game.clips.wide);
    return { upright, wide, id: `${game.id}.${upright?.id ?? "-"}.${wide?.id ?? "-"}` };
  }

  function clipOf(
    key: string,
    slot: number,
    game: ListedGame,
    maker: Maker | undefined,
    following: boolean,
    viewerId: string | null,
    marks: ReadonlyMap<string, ClipMarks>,
    friends: ReadonlyMap<string, FriendLikes>,
    soon = false,
  ): FeedClip {
    const { upright, wide, id } = selection(game, slot);
    const liked = friends.get(game.id) ?? NO_FRIENDS;
    return {
      id,
      gameId: game.id,
      ...(soon && { soon: true as const }),
      key,
      slug: game.slug,
      name: game.name,
      oneLine: game.oneLine,
      upright: source(upright ?? wide, !upright),
      wide: source(wide ?? upright, !wide),
      maker:
        maker === undefined
          ? null
          : {
              handle: maker.handle,
              name: maker.name,
              photo: maker.photoKey === null ? null : deps.media(maker.photoKey),
              listed: maker.listed,
              following,
              mine: game.makerUserId === viewerId,
            },
      marks: marks.get(game.id) ?? NO_MARKS,
      friends: {
        faces: liked.faces.map(face => ({
          name: face.name,
          photo: face.photoKey === null ? null : deps.media(face.photoKey),
        })),
        more: liked.more,
      },
    };
  }

  /** The friends who liked these games, or nobody when signed out, nothing was shown, or no reader was given. */
  async function friendLikesOf(
    viewerId: string | null,
    games: readonly { id: string }[],
  ): Promise<Map<string, FriendLikes>> {
    if (viewerId === null || games.length === 0 || deps.friendLikesOf === undefined) return new Map();
    return deps.friendLikesOf(
      viewerId,
      games.map(game => game.id),
    );
  }

  const pageForSlug = (slug: string, asking: Asking = CROWD, viewerId: string | null = null, ageBand: ListAge = null) =>
    makePage(null, asking, viewerId, ageBand, slug);

  /**
   * A first page of Fresh with one post before it, and its game's own picture, which a link's preview shows. Null when this person can't see
   * that post, whatever the reason. Who can is decided with the post, so a grown-up opens one of a game for grown-ups, which no list has.
   */
  async function pageForPost(
    postId: string,
    asking: Asking = CROWD,
    viewerId: string | null = null,
    ageBand: ListAge = null,
  ): Promise<{ page: FeedPage; lead: FeedPost; picture: string | null } | null> {
    const playing = deps.playingNow?.(),
      view = await deps.posts?.one(viewerId === null ? null : readerOf(viewerId, ageBand), postId);
    const found = view && (await deps.liveGameBySlug?.(view.slug));
    if (!view || !found) return null;
    const game = ready(found),
      makerIds = [game.makerUserId];
    const [page, makers, followed] = await Promise.all([
      makePage(null, asking, viewerId, ageBand),
      deps.makersOf(makerIds),
      viewerId === null ? undefined : deps.followedAmong?.(viewerId, makerIds),
    ]);
    if (!page) return null;
    const lead = postOf(
        `c.${view.post.id}~`,
        null,
        view,
        game,
        makers.get(game.makerUserId),
        !!followed?.has(game.makerUserId),
        viewerId,
      ),
      { upright, wide } = selection(game, 0);
    return {
      page: withPlaying({ ...page, posts: [lead] }, [game], playing),
      lead,
      picture: source(wide ?? upright, false)?.poster ?? null,
    };
  }

  /**
   * The games with these names, in the order asked for, as a visitor who isn't signed in may see them. A name whose game
   * is not out, was taken down, is 18+, has no clip or has a paused maker is left out. It never asks a ranker, and reads
   * no plays and no marks.
   */
  async function shown(slugs: readonly string[]): Promise<ShownGame[]> {
    if (!slugs.length) return [];
    const games = ((await deps.liveGamesBySlug?.(slugs)) ?? []).flatMap(game => offered(game, null));
    if (!games.length) return [];
    const makerIds = [...new Set(games.map(game => game.makerUserId))];
    const [unpaused, makers] = await Promise.all([deps.unpausedAmong?.(makerIds), deps.makersOf(makerIds)]);
    return [...new Set(slugs)].flatMap(slug => {
      const game = games.find(one => one.slug === slug);
      if (!game || !unpaused?.has(game.makerUserId)) return [];
      return [
        clipOf(`shown-${game.publicId}`, 0, game, makers.get(game.makerUserId), false, null, new Map(), new Map()),
      ];
    });
  }

  return { page, pageForSlug, pageForPost, postsPage, followedPage, yourTurnPage, shown, health, clipHint };
}

export type FeedService = ReturnType<typeof createFeedService>;
