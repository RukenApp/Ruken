import type { Step, StrikeReason } from "../../accounts/accounts.browser.ts";
import type { BanAsk } from "./asks.browser.ts";
import type { RefundView } from "./refunds.browser.ts";

export { default as Safety } from "../Safety.svelte";

/** What staff can add to a strike, and what they must say to lift a suspension. Both go in the record. */
export const STRIKE_NOTE_LONGEST = 300;
export const LIFT_WHY_LONGEST = 500;

/** `fades` has passed when the state is `faded`. */
export interface StrikeRow {
  id: string;
  reason: StrikeReason;
  note: string | null;
  at: string;
  fades: string;
  state: "counts" | "faded" | "lifted";
}
/** `until` is null when the account is gone for good. */
export interface HoldRow {
  id: string;
  reason: StrikeReason;
  at: string;
  until: string | null;
  state: "now" | "ended" | "lifted";
}
/** An account's strikes and suspensions, newest first. */
export interface Standing {
  /** What the next strike does. The press sends it back, so nobody gives a harder step than the one they read. */
  next: Step;
  onStaff: boolean;
  strikes: StrikeRow[];
  holds: HoldRow[];
  /** The running suspension that ends last. A lift ends every one whose state is `now`, and names them all. */
  hold: HoldRow | null;
  /** The ask to close it for good that waits, for someone who may ask or answer. */
  ask: BanAsk | null;
  /**
   * What `Gone for good` does for this person: it asks a second person, or their own yes is enough because nobody else could
   * answer. Null when they can't ask now.
   */
  bans: "ask" | "alone" | null;
}
/** What a press on it answers. `until` is when the person can come back, or null when nothing stops them. */
export interface Decided {
  until: string | null;
  standing: Standing;
}
/** A press that was refused because of how the account stands now. */
export interface Refused {
  says: string;
  standing: Standing;
}
/**
 * What an ask or an answer to one answers. `standing` is null for someone who can't open the account's strikes, and `refund`
 * is there when the ask was about a payment.
 */
export interface Asked {
  standing: Standing | null;
  refund?: RefundView;
}

/** One suspension in the Safety room. `until` is null when the account is gone for good. */
export interface SafetyRow {
  id: string;
  account: string;
  name: string;
  reason: StrikeReason;
  at: string;
  until: string | null;
  by: string | null;
  /** Set when a person ended it. */
  lifted: { by: string | null; at: string } | null;
  /** The yes that closed it for good. `by` is who said it. */
  yes: { why: string; by: string | null; alone: boolean } | null;
}
/** `you` is the name of the person looking. */
export interface SafetyView {
  now: number;
  you: string;
  asks: BanAsk[];
  held: SafetyRow[];
  ended: SafetyRow[];
}
