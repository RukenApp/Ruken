import type { PlayViewer, PlayBasis, PlayGame } from "./may-play.ts";

export type PlayFrom = "grown" | { left: number; top: number; width: number; height: number };

export interface GamePreview {
  id: string;
  slug: string;
  name: string;
  maker: string;
  clips: { shape: string; src: string; poster: string }[];
}

/** The small line over a game. `percent` is null while the game is too new for numbers. */
export type GameNote = { kind: "achievement"; title: string; percent: number | null } | { kind: "owned"; name: string };

/** Takes what a game reports in one play. The kit's is above this feature, so a route hands it to the play screen. */
export type MakeReporter = (session: { id: string; token: string }, tell: (note: GameNote) => void) => { earn(code: string): void };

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
  gameBySlug(slug: string): Promise<(PlayGame & { preview: GamePreview }) | null>;
  reusablePass(owner: PassOwner, through: Date): Promise<PassRow | null>;
  addPass(row: PassOwner & PassRow & { madeAt: Date }): Promise<void>;
  addSession(row: PassOwner & {
    id: string; passId: string; basis: PlayBasis; tokenHash: string; startedAt: Date;
  }): Promise<void>;
  session(id: string): Promise<{
    tokenHash: string; startedAt: Date; gameId: string; userId: string | null; basis: PlayBasis;
  } | null>;
  /** `over` when the player was suspended after the session began. */
  appendBeat(row: { sessionId: string; receivedAt: Date; attentive: boolean }, minimumGapMs: number): Promise<"recorded" | "too_soon" | "over">;
  reportBroken(viewer: Pick<PlayViewer, "userId" | "ageBand">, gameId: string, now: Date): Promise<boolean>;
}

// Unit B provides the shared limiter. The play service only needs this operation.
export interface PlayLimiter {
  hit(key: string, rule: { max: number; windowMs: number }): Promise<{ allowed: boolean }>;
}
