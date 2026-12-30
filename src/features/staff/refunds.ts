import { yearBefore } from "../../lib/year-before.ts";

/** What the press would do: give it back, ask Money, or give it back with nobody else there to ask. */
export const REFUND_STEPS = ["refund", "ask", "alone"] as const;
export type RefundStep = (typeof REFUND_STEPS)[number];

/**
 * The refund rule (staff spec, section 8). One payment goes back with one person's yes. More than one, or a member who had a
 * refund in the last 12 months, needs a second person with `refund_yes`. The Owner and Money ask too, unless nobody else can
 * answer. Null for someone who may not refund.
 */
export function refundStep(
  ask: {
    mayRefund: boolean;
    payments: number;
    refundedAt: Date | null;
    /** This person has `refund_yes`. */ mayAnswer: boolean;
    /** Nobody else could. */ alone: boolean;
  },
  now: Date,
): RefundStep | null {
  if (!ask.mayRefund) return null;
  if (ask.payments === 1 && (!ask.refundedAt || ask.refundedAt <= yearBefore(now))) return "refund";
  return ask.mayAnswer && ask.alone ? "alone" : "ask";
}
