import type { AgreementStore } from "./agreement.ts";
import type { ContentAnswers } from "./content.ts";
import type { Held, mergedAnswers } from "./held.ts";
import type { Age, Mark } from "./page.ts";
import type { Answers, Part } from "./questions.ts";
import type { StillOpen } from "./repository.ts";

export type State = "draft" | "waiting" | "live" | "sent_back" | "taken_off" | "taken_down" | "thrown_away";
export interface MakerGame extends Answers, Held {
  bannerKey?: string | null;
  id: string;
  slug: string;
  publicId: string;
  makerUserId: string;
  state: State;
  adultOn: Date | null;
  livePullId: string | null;
  pendingPullId: string | null;
  newestPullId: string | null;
  pullProblem: string | null;
  pendingSince: Date | null;
  changedAt: Date | null;
  releasedAt: Date | null;
  ageRating: Age | null;
  contentMarks: Mark[];
  contentNote: string | null;
  controls: string[];
  serverAreas: string[];
  languages: string[];
  goodToKnow: string[];
  repoFullName: string | null;
  repoFolder: string;
  repoBranch: string | null;
  madeWith: string | null;
  connectHosts: string[];
  toFix: Part[];
  poster?: string;
  everLive: boolean;
  hasHeldMedia: boolean;
  showsPlayerCount: boolean;
  clipCount: number;
}

export type Changes = Omit<ReturnType<typeof mergedAnswers>, "contentAnswers" | "bannerKey"> & Partial<Held> & {
  bannerKey?: string | null;
  contentAnswers?: (ContentAnswers & { rightAway?: true }) | { rightAway: true } | null;
  look?: import("./game-theme.ts").Look;
  slug?: string;
  state?: State;
  stateReason?: string | null;
  livePullId?: string | null;
  pendingPullId?: string | null;
  pendingSince?: Date | null;
  pullProblem?: string | null;
  changedAt?: Date | null;
  acceptedSeenAt?: Date | null;
  playtestAsking?: boolean;
  showsPlayerCount?: boolean;
  toFix?: Part[];
};

/** Somewhere in a game that a clip or a picture was, with all its row had. `up` is one that players had. A banner and the picture of news have no row. */
export type GamePlace = { up: boolean } & (
  | { as: "clip"; shape: "upright" | "wide"; position: number; contentType: string; bytes: number }
  | { as: "picture"; position: number; contentType: string; bytes: number; width: number | null; height: number | null; alt: string }
  | { as: "banner" }
  | { as: "update"; id: string }
);
/** The game a clip or a picture was taken out of, and each place it was in. */
export type GameFrom = { gameId: string; places: GamePlace[] };

export interface GameStore extends AgreementStore {
  gameForMaker(slug: string, userId: string): Promise<MakerGame | null>;
  taken(candidates: string[]): Promise<string[]>;
  create(data: { name: string; slug: string; publicId: string; makerUserId: string }): Promise<{ id: string; slug: string }>;
  save(id: string, changes: Changes): Promise<void>;
  promoteMedia(id: string, at: Date): Promise<string[]>;
  discardHeld(id: string): Promise<string[]>;
  pullIds(gameId: string): Promise<string[]>;
  ownsPull(id: string, pullId: string): Promise<boolean>;
}

export interface GamesRepository extends GameStore {
  locked<T>(slug: string, userId: string, action: (store: GameStore, tx: Parameters<StillOpen>[0]) => Promise<T>): Promise<T>;
  byId<T>(id: string, action: (store: GameStore, game: MakerGame) => Promise<T>): Promise<T>;
}

export interface LibraryCard {
  name: string;
  slug: string | null;
  poster: string | null;
}
export type ReadGameCards = (viewer: Pick<import("../accounts/accounts.browser.ts").Viewer, "ageBand">,
  ids: string[], includeGone?: boolean) => Promise<Map<string, LibraryCard>>;
