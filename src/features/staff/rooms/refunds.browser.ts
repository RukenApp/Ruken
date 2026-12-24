import type { RefundStep } from "../refunds.ts";
import type { RefundAsk } from "./asks.browser.ts";

export const REFUND_REASONS = ["twice", "asked", "mistake", "other"] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

/** A member's payments, for someone who may refund one. Anyone else is told only that they may not. */
export interface RefundView {
  /** False until membership can be paid for. */
  open: boolean;
  may: boolean;
  last: { id: string; at: string; cents: number } | null;
  /** What the button does, or null when there is none. The press sends it back, so nobody does more than they read. */
  step: RefundStep | null;
  /** When this member last had a refund. */
  given: string | null;
  /** `by` is who said no, and null for someone who left. `why` is what they said. `refused` is the provider's no to the last try. */
  ask: { state: "waiting" | "no" | "refused"; by: string | null; why: string | null } | null;
  /** The ask that waits, for someone who may ask or answer. */
  waits: RefundAsk | null;
}
