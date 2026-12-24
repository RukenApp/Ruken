import type { DisputeState } from "./disputes.browser.ts";

export { default as PaymentPage } from "../money/PaymentPage.svelte";

/** One payment, in cents. */
export interface PaymentView {
  now: number;
  id: string;
  /** Coinflow's own number for it. */
  number: string;
  at: string;
  /** An extra's name and its game's, or null for a membership. */
  thing: string | null; game: string | null;
  cents: number; tax: number; fee: number; ruken: number;
  /** What a studio got of it: its own extra's part, or the part for bringing the member. Null when no studio did. `month` is the statement it is on. */
  studio: { id: string; name: string | null; cents: number; month: string } | null;
  /** What the makers' pool got. Null for an extra. */
  pool: number | null;
  /** It is put aside until the last day of a long membership. */
  aside: boolean;
  /** When it went back, and what came off the studio's statement of `month`. */
  back: { kind: "refund" | "dispute"; at: string; month: string; studio: number } | null;
  dispute: { id: string; state: DisputeState; by: string } | null;
  /** Who paid. Null when they left. `own`: it is the reader's. */
  buyer: { id: string; name: string; own: boolean } | null;
  /** Whether this person may open someone's account, and pick "The law" as a why. */
  opens: boolean; law: boolean;
}
