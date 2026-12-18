import type { PlayBasis, PlayGame } from "./may-play.ts";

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
  gameBySlug(slug: string): Promise<PlayGame | null>;
  reusablePass(owner: PassOwner, through: Date): Promise<PassRow | null>;
  addPass(row: PassOwner & PassRow & { madeAt: Date }): Promise<void>;
  addSession(row: PassOwner & {
    id: string; passId: string; basis: PlayBasis; tokenHash: string; startedAt: Date;
  }): Promise<void>;
  session(id: string): Promise<{ tokenHash: string; startedAt: Date } | null>;
  appendBeat(row: { sessionId: string; receivedAt: Date; attentive: boolean }, minimumGapMs: number): Promise<boolean>;
  reportBroken(userId: string, gameId: string, now: Date): Promise<boolean>;
}

// Unit B provides the shared limiter. The play service only needs this operation.
export interface PlayLimiter {
  hit(key: string, rule: { max: number; windowMs: number }): Promise<{ allowed: boolean }>;
}
