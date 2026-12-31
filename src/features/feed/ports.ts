import type { ListAge } from "./list-age.ts";
export type { Ranker } from "./ranker.ts";

export interface EncodedClip {
  id: string;
  key: string;
  ladder: number[];
}

export interface ListedGame {
  id: string;
  publicId: string;
  slug: string;
  name: string;
  oneLine: string;
  makerUserId: string;
  ageRating: string;
  liveSince: Date;
  /** The codes of its genres and moods, by which Search finds it. */
  kinds?: string[];
  /** Its maker shows how many are playing it. Never so while the owner hasn't opened that. */
  pulse?: boolean;
  clips: { upright: EncodedClip[]; wide: EncodedClip[] };
}

export interface PlayDayRow {
  userId: string;
  gameId: string;
  day: string;
  beats: number;
  basis: "member" | "free_game";
}

export interface Maker {
  handle: string;
  name: string;
  photoKey: string | null;
  listed: boolean;
}

export interface Counts {
  likes: number;
  saves: number;
  reposts: number;
}

export interface FeedRepository {
  soonGames(): Promise<ListedGame[]>;
  liveGames(): Promise<ListedGame[]>;
  liveGameBySlug(slug: string): Promise<ListedGame | null>;
  liveGamesBySlug(slugs: readonly string[]): Promise<ListedGame[]>;
  /** Which of these makers' accounts are active, with no pause or ban on them now. */
  unpausedAmong(userIds: readonly string[]): Promise<Set<string>>;
  makersOf(userIds: readonly string[]): Promise<Map<string, Maker>>;
  memberBeatsByGame(since: Date, now: Date): Promise<Map<string, number>>;
  /** Everyone's, or one person's. */
  playDays(since: Date, now: Date, gameIds: readonly string[], userId?: string): Promise<PlayDayRow[]>;
  markCounts(gameIds: readonly string[]): Promise<Map<string, Counts>>;
}

/** Who a page is for. Null when nobody is signed in. */
export type FeedReader = { userId: string; ageBand: NonNullable<ListAge> } | null;

/** What a card in the feed says of a creator's post, beside its game. */
export interface PostInfo {
  by?: { name: string; handle: string | null };
  id: string;
  kind: "clip" | "stream";
  /** The creator's own words, or the title of a stream while it is live. */
  says: string | null;
  /** `handle` is null when their page isn't there for others, so the name is words and no link. */
  creator: { name: string; handle: string | null; photo: string | null; following: boolean; mine: boolean };
  /** Null for a clip. `channel` is its name at the place, or null once that was unlinked. `endedAt` is null while it is live. */
  stream: {
    place: "twitch" | "kick";
    channel: string | null;
    live: boolean;
    watching: number | null;
    endedAt: string | null;
    endedAgoMs?: number;
    pages?: { channel: string; frame: string | null };
  } | null;
}
/** A post that this person can see, before it has its game's clip beside it. `file` is null for a stream, which shows that clip. */
export interface PostView {
  gameId: string;
  slug: string;
  post: PostInfo;
  marks: Counts & { liked: boolean; saved: boolean; reposted: boolean };
  file: { wide: boolean; poster: string; files: { size: number; url: string }[] } | null;
}
/** What the feed asks of creators' posts. Nothing in an answer is of a post that this person can't see. */
export interface FeedPosts {
  /** The posts for one page, each after one of its clips. `gameId` is null for a clip whose game this person isn't shown. */
  forPage(
    viewer: FeedReader,
    seed: string,
    clips: readonly { key: string; gameId: string | null }[],
  ): Promise<{ key: string; after: string; view: PostView }[]>;
  /** What these people posted lately, the newest first. */
  ofPeople(viewer: NonNullable<FeedReader>, creatorIds: readonly string[]): Promise<PostView[]>;
  one(viewer: FeedReader, postId: string): Promise<PostView | null>;
}

export const media = (key: string) => `/media/${key}`;

// The view contract stays independent of the server search and game repositories.
export type FoundMember = Pick<Maker, "handle" | "name"> & { photo: string | null; following: boolean };

/** What Search shows before anything is typed. `kinds` are the words themselves, as a search finds them. */
export interface Browse {
  games: Found["games"];
  kinds: string[];
}

export interface Found {
  members: FoundMember[];
  memberState: "none" | "ready" | "limited" | "signed-out";
  games: (Pick<ListedGame, "slug" | "name" | "oneLine"> & { maker: string | null; still: string })[];
  /** `following` is left out for the viewer's own page, which has no Follow. */
  makers: (Pick<Maker, "handle" | "name"> & {
    photo: string | null;
    following?: boolean;
    /** Those this viewer can find. */ games: number;
  })[];
}
