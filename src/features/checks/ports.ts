import type { Decision, State } from "../games/games.ts";
import type { Fix } from "./send-back.ts";

export interface ReviewSnapshot {
  id: string;
  state: State;
  pendingPullId: string | null;
  pendingSince: Date | null;
  changedAt: Date | null;
  livePullId: string | null;
}

export type Call =
  | { do: "accept"; seen?: string }
  | { do: "send-back"; parts: Fix[]; seen?: string }
  | { do: "take-down"; reason: string; seen?: string };

export interface HeldReview {
  id: string;
  gameId: string;
  pullId: string;
  decidedAt: Date;
  decision: Decision["decision"];
  parts: Pick<Fix, "part">[];
}

export interface DayStore {
  alreadySent(day: Date): Promise<boolean>;
  due(day: Date): Promise<HeldReview[]>;
  /** `adults` says whether it would be an 18+ game once let in. */
  lock(id: string): Promise<(ReviewSnapshot & { adults: boolean }) | null>;
  apply(id: string, decision: Decision): Promise<string[]>;
  recordOutcome(reviewId: string, result: "applied" | "lapsed"): Promise<void>;
  recordDay(day: Date, seats: number): Promise<void>;
}
