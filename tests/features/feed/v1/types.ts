// Only the V1 service dependencies used by the synthetic worlds and ranker tests.
export interface LiveGame {
  id: string;
  publicId: string;
  slug: string;
  name: string;
  oneLine: string;
  freeToPlay: boolean;
  /** The maker's choice: the page says how many people played it this week only while this is true. */
  showsPlayerCount: boolean;
  makerUserId: string;
  livePullId: string;
  /** The servers the live pull's game may reach (the list as it stood at that pull). */
  connectHosts: string[];
  /** Who the game is for, and what an 18+ game says it has: what the page shows players. */
  ageRating: string;
  contentMarks: string[];
  clips: { upright: string; wide: string };
}
export interface ListedGame extends LiveGame {
  liveSince: Date;
}
export interface ClipMarks {
  likes: number;
  liked: boolean;
  saved: boolean;
  reposted: boolean;
}
export interface FriendLikes {
  faces: { name: string; photoKey: string | null }[];
  more: number;
}
export interface FeedPublic {
  learned: boolean;
  teenPersonal: boolean;
  windowDays: number;
}
export const FEED_PUBLIC_DEFAULTS: FeedPublic = { learned: false, teenPersonal: false, windowDays: 7 };
export type Asking = { kind: "crowd" } | { kind: "full"; id: string };
export const CROWD: Asking = { kind: "crowd" };
