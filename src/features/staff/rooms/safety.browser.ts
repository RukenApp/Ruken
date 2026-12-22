import type { Step, StrikeReason } from "../../accounts/accounts.browser.ts";

/** What staff can add to a strike, and what they must say to lift a suspension. Both go in the record. */
export const STRIKE_NOTE_LONGEST = 300;
export const LIFT_WHY_LONGEST = 500;

/** `fades` has passed when the state is `faded`. */
export interface StrikeRow { id: string; reason: StrikeReason; note: string | null; at: string; fades: string; state: "counts" | "faded" | "lifted" }
/** `until` is null when the account is gone for good. */
export interface HoldRow { id: string; reason: StrikeReason; at: string; until: string | null; state: "now" | "ended" | "lifted" }
/** An account's strikes and suspensions, newest first. */
export interface Standing {
  /** What the next strike does. The press sends it back, so nobody gives a harder step than the one they read. */
  next: Step;
  onStaff: boolean;
  strikes: StrikeRow[];
  holds: HoldRow[];
  /** The running suspension that ends last. A lift ends every one whose state is `now`, and names them all. */
  hold: HoldRow | null;
}
/** What a press on it answers. `until` is when the person can come back, or null when nothing stops them. */
export interface Decided { until: string | null; standing: Standing }
/** A press that was refused because of how the account stands now. */
export interface Refused { says: string; standing: Standing }
