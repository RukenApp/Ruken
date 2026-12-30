import { MONEY_WAIT_MS } from "../answer.ts";
import type { FinalAsk } from "./asks.browser.ts";

export { default as MonthClose } from "../money/MonthClose.svelte";

/** A payout nobody can explain, as a check took it: gone, or back. Its cents are its own, without a fee. The name is null for Ruken's own, and for someone who left. */
export interface UnsurePayout {
  id: string;
  name: string | null;
  own: boolean;
  cents: number;
  did: "gone" | "back";
}
/** What a check found that the provider holds, and what it took as known. In cents. `goneCents` and `backCents` have the payouts' fees in them. */
export interface MonthSeen {
  oursCents: number;
  theirsCents: number;
  waitingCents: number;
  waitingBackCents: number;
  goneCents: number;
  backCents: number;
  /** Null for a check that was only read again: what is kept of one doesn't say which payouts they were. */
  payouts: UnsurePayout[] | null;
}
/** One thing that keeps a month from going final, as `Difference` in the books. */
export type MonthDifference =
  | { what: "payment" | "refund" | "dispute"; id: string; ours: number | null; theirs: number | null }
  | { what: "late_payment" | "late_refund" | "sending"; id: string; cents: number }
  | { what: "held"; ours: number; theirs: number }
  | { what: "more"; count: number };
/** Whether waiting is all that anyone here can do about what a check found: a payout on its way, or a fee that Coinflow hasn't said. */
export const onlyWaits = (differences: readonly { what: MonthDifference["what"] }[]) =>
  differences.every(({ what }) => what === "sending" || what === "late_payment" || what === "late_refund");
/** Why a month can't go final now. `changed`: somebody checked it again or closed it. `sums`: its statements don't add up. */
export type FinalStop = "open" | "earlier" | "early" | "unchecked" | "differs" | "moved" | "changed" | "sums";
export interface Closed {
  asked: string | null;
  yes: string | null;
  alone: boolean;
}
/** What our books have of a month, in cents, as Ruken's money has it. */
export interface MonthBooks {
  in: number;
  owed: number;
  keeps: number;
  fees: number;
}
/** The month the page is about. */
export interface ClosingMonth {
  /** As 2026-11. */
  month: string;
  /** `open`: it should have closed by now, and waits for a day of play or a payment. */
  state: "open" | "closed" | "final";
  books: MonthBooks;
  /** The first day it can go final, and the day it did. */
  from: string;
  finalOn: string | null;
  statements: number;
  stop: FinalStop | null;
  check: (MonthSeen & { id: string; at: string; differences: MonthDifference[] }) | null;
  ask: FinalAsk | null;
  /** Null until it is final, or when nobody is known to have asked. */
  by: Closed | null;
}
export interface CloseView {
  now: number;
  /** Null while no month is due yet. */
  month: ClosingMonth | null;
  /** Whether this person may check a month and close it, and whether nobody else could say yes to that. */
  can: boolean;
  alone: boolean;
  /** The other months that are final, the newest first. */
  past: { month: string; finalOn: string | null; by: Closed | null }[];
}
/** The money room's line about it. `waits`: it waits for a second yes, and `yours` for this person's. */
export interface CloseRow {
  month: string;
  state: "waits" | "yours" | "due" | "early" | "final";
  day: string | null;
}

/** How long the page waits for a check. Coinflow lists a whole month, so it takes longer than any other press. The Close press checks first, and then may make the month final. */
export const CHECK_WAIT_MS = 150_000,
  CLOSE_WAIT_MS = CHECK_WAIT_MS + MONEY_WAIT_MS;
