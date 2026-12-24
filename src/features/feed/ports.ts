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
  playDays(since: Date, now: Date, gameIds: readonly string[]): Promise<PlayDayRow[]>;
  markCounts(gameIds: readonly string[]): Promise<Map<string, Counts>>;
}

export const media = (key: string) => `/media/${key}`;

// The view contract stays independent of the server search and game repositories.
export type FoundMember = Pick<Maker, "handle" | "name"> & { photo: string | null; following: boolean };

export interface Found {
  members: FoundMember[];
  memberState: "none" | "ready" | "limited" | "signed-out";
  games: (Pick<ListedGame, "slug" | "name" | "oneLine"> & { maker: string | null; still: string })[];
  makers: (Pick<Maker, "handle" | "name"> & { photo: string | null })[];
}
