import type { Team } from "./teams.ts";
import type { SaidReason } from "./standing.ts";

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
  /** The studios they are on the team of. */
  teams?: readonly Team[];
  /** The studio this sign-in uses Ruken as, by the account's own word. `usingOf` says whether it still counts. */
  usingId?: string | null;
  /** The person behind a studio, while this is one. */
  personId?: string;
  /** What that person is on its team, while this is one. */
  personRole?: Team["role"];
}

/** A suspended person's session. They read as signed out, and see one page. */
export interface HeldSession {
  userId: string;
  sessionId: string;
  held: { reason: SaidReason; /** Null when the account is gone for good. */ until: Date | null };
}

export interface WaitingSession {
  userId: string;
  sessionId: string;
  purgeAfter: Date;
}
