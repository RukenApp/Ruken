import type { StrikeReason } from "./standing.ts";

export type RunInBackground = (task: () => Promise<void>) => void;

export interface Viewer {
  userId: string;
  sessionId: string;
  name: string;
  handle: string | null;
  ageBand: "under16" | "under18" | "adult";
  ageVerified: boolean;
  isMember: boolean;
  isStaff: boolean;
}

/** A suspended person's session. They read as signed out, and see one page. */
export interface HeldSession {
  userId: string;
  sessionId: string;
  held: { reason: StrikeReason; /** Null when the account is gone for good. */ until: Date | null };
}

export interface WaitingSession {
  userId: string;
  sessionId: string;
  purgeAfter: Date;
}
