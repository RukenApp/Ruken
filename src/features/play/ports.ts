import type { Snippet } from "svelte";
import type { PlayViewer, PlayBasis, PlayGame } from "./may-play.ts";

export type PlayFrom = "grown" | { left: number; top: number; width: number; height: number };

export interface GamePreview {
  id: string;
  slug: string;
  name: string;
  maker: string;
  makerPhoto: string | null;
  controls: string[];
  clips: { shape: string; src: string; poster: string }[];
}

/** The small line over a game. `percent` is "few" while fewer than 10 players have it, and null while the game is too new for numbers. `test` says that its maker is only trying it. */
export type GameNote = (
  { kind: "achievement"; title: string; percent: number | "few" | null } | { kind: "owned"; name: string }
) & { test?: boolean };

/** Takes what a game reports in one play. The kit's is above this feature, so a route hands it to the play screen. `say` is for an
 * event, or for a stat with its value, and `close` for a game that has gone. */
export type MakeReporter = (
  session: { id: string; token: string },
  tell: (note: GameNote) => void,
) => { earn(code: string): void; say?(code: string, stat?: number): void; close?(): void };

/** An extra this person owns. A game is told its code and nothing else. */
export interface OwnedExtra {
  code: string;
  name: string;
}

/** A game's store while it is played. The store is above this feature, so a route hands it over as the context `play-store`. */
export interface PlayStore {
  /** It is the maker's own test: nothing is sent, nobody pays, and what they buy is theirs until the page goes. */
  readonly test?: boolean;
  /** What this person owned as the play began, or null when that couldn't be read. */
  readonly owned: string[] | null;
  /** Whether there may be a store to read. It is true when nobody could say yet. */
  readonly there: boolean;
  /** What the paused card calls it, or nothing while no reading has found anything in it for this person. */
  readonly words?: { title: string; whole?: string };
  /** Reads the store again, and gives what this person owns in it. */
  read(): Promise<OwnedExtra[]>;
  /** Whether a game may open the card on this extra, by what was read last. The card is loaded by then. */
  mayOpen(code: string): Promise<boolean>;
  /** The extras, on the paused card. */
  list: Snippet<[{ read: () => Promise<void>; onbuy: (code: string) => void }]>;
  /** The buy card, over everything. `opened` is a game's ask. */
  card: Snippet<[{ code: string; opened: boolean; onbought: (extra: OwnedExtra) => void; onclose: () => void }]>;
  /** Leaves the game for the store's own page. A test has none. */
  whole?(): void;
}

export interface PassOwner {
  userId: string;
  gameId: string;
  pullId: string;
}

interface PassRow {
  id: string;
  expiresAt: Date;
}

export interface PlayRepository {
  /** The game as `version` of it is played, when that is named: its own files and age. Null when there is none. */
  gameBySlug(slug: string, version?: string | null): Promise<(PlayGame & { preview: GamePreview }) | null>;
  reusablePass(owner: PassOwner, through: Date): Promise<PassRow | null>;
  addPass(row: PassOwner & PassRow & { madeAt: Date }): Promise<void>;
  /** Whether the files of this pull run on threads, as Unreal's do. */
  usesThreads(pullId: string): Promise<boolean>;
  addSession(
    row: PassOwner & {
      id: string;
      passId: string;
      basis: PlayBasis;
      tokenHash: string;
      startedAt: Date;
    },
  ): Promise<void>;
  session(id: string): Promise<{
    tokenHash: string;
    startedAt: Date;
    gameId: string;
    userId: string | null;
    basis: PlayBasis;
  } | null>;
  /** `over` when the player was suspended after the session began. */
  appendBeat(
    row: { sessionId: string; receivedAt: Date; attentive: boolean },
    minimumGapMs: number,
  ): Promise<"recorded" | "follow" | "too_soon" | "over">;
  reportBroken(viewer: Pick<PlayViewer, "userId" | "ageBand">, gameId: string, now: Date): Promise<boolean>;
}

// Unit B provides the shared limiter. The play service only needs this operation.
export interface PlayLimiter {
  hit(key: string, rule: { max: number; windowMs: number }): Promise<{ allowed: boolean }>;
}
