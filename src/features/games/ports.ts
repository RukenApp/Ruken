import type { AgreementStore } from "./agreement.ts";
import type { ContentAnswers } from "./content.ts";
import type { Held, mergedAnswers } from "./held.ts";
import type { Age, Mark } from "./page.ts";
import type { Answers, Part } from "./questions.ts";
import type { StillOpen } from "./repository.ts";

/** Who changes a studio's game: someone on its team. `edits` is for someone who can edit, whose changes wait for an Owner. */
export interface Hand { personId: string; edits: boolean }
export type State = "draft" | "waiting" | "live" | "sent_back" | "taken_off" | "taken_down" | "thrown_away";
export interface MakerGame extends Answers, Held {
  bannerKey?: string | null;
  look?: unknown;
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
  zipName: string | null;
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
  /** Who opened it, when they act for a studio. */
  hand?: Hand;
}

export type Changes = Omit<ReturnType<typeof mergedAnswers>, "contentAnswers" | "bannerKey"> & Partial<Held> & {
  bannerKey?: string | null;
  contentAnswers?: (ContentAnswers & { rightAway?: true }) | { rightAway: true } | null;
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

export interface GameStore extends AgreementStore {
  gameForMaker(slug: string, userId: string): Promise<MakerGame | null>;
  taken(candidates: string[]): Promise<string[]>;
  create(data: { name: string; slug: string; publicId: string; makerUserId: string }): Promise<{ id: string; slug: string }>;
  save(id: string, changes: Changes): Promise<void>;
  promoteMedia(id: string, at: Date): Promise<string[]>;
  discardHeld(id: string): Promise<string[]>;
  /** Writes down who changed these parts of a live game, when a studio made it. */
  credit(id: string, parts: readonly Part[], at: Date): Promise<void>;
  /** Forgets who changed these parts, or all of them, as nothing in them waits any more. */
  uncredit(id: string, parts?: readonly Part[]): Promise<void>;
  /** Asks an Owner to say yes to what waits in a game. The newest ask stands. */
  askOwner(id: string, at: Date): Promise<void>;
  /** An Owner sends it back with why. False when nobody asks now. */
  sendBackAsk(id: string, words: string, at: Date): Promise<boolean>;
  dropAsk(id: string): Promise<void>;
  /** Whether an Owner is asked about a game, or something waits in it that they didn't change themselves. Never for a maker's own game. */
  othersWork(id: string): Promise<boolean>;
  pullIds(gameId: string): Promise<string[]>;
  ownsPull(id: string, pullId: string): Promise<boolean>;
  /** Gives files that are sent a number, once. */
  versionSent(gameId: string, pullId: string, at: Date): Promise<void>;
  versionLive(gameId: string, pullId: string, at: Date, rated: import("./versions.ts").Rated): Promise<void>;
  versionNamed(gameId: string, pullId: string, name: string): Promise<void>;
  versionsGone(gameId: string, at: Date): Promise<void>;
  /** No version players pick from waits for a check any more, as the game is off Ruken. */
  versionsUnsent(gameId: string): Promise<void>;
  versions(gameId: string): Promise<import("./versions.ts").Sent>;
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
