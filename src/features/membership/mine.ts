import { yearBefore } from "../../lib/year-before.ts";
import { pastDuePausesAt, premiumAccess, type AccessFields } from "./access.ts";

/** What a person reads about their own membership in Settings. `until` is the moment they stop being a member. */
export type Mine =
  | { state: "free" }
  /**
   * `cents` is what they last paid, or 0 when no payment is kept. A payment that failed leaves nothing to renew on `until`.
   * `back` is what they can have back by themselves now, or 0. `stays` says they are still a member after it, as another payment
   * covers these days or later ones. `started` says a refund of these days has no answer yet, so neither the days nor a next payment is sure.
   */
  | { state: "paid"; cents: number; until: string; renews: boolean; back: number; started?: true; stays?: true }
  | { state: "canceling"; until: string; started?: true }
  /** `before` says they were a member once. */
  | { state: "none"; before: boolean }
  /** Only a press answers this: the payment for the days they were in went back, and the membership ended with it unless `stays`. */
  | { state: "refunded"; cents: number; stays?: true };
export type Press = "cancel" | "keep";

export interface Own extends AccessFields {
  user: {
    /** Every payment, the newest first, with its refund and one that was started and has no answer yet. */
    membershipCharges: {
      id: string;
      cents: number;
      periodStart: Date;
      periodEnd: Date;
      refundIntent: { id: string } | null;
      membershipRefunds: { id: string }[];
    }[];
    /** Their last refund. */
    membershipRefunds: { at: Date }[];
  };
}

/** Whether a payment was for the days someone is in at that moment. */
const covers = (charge: { periodStart: Date; periodEnd: Date }, now: Date) =>
  charge.periodStart <= now && now < charge.periodEnd;

/** Whether a payment went back. */
export const wentBack = ({ membershipRefunds: [refund] }: { membershipRefunds: unknown[] }) => !!refund;

const endOf = (row: AccessFields) => (row.state === "past_due" ? pastDuePausesAt(row) : row.currentPeriodEnd);

/**
 * The payment a member can have back by themselves: the one for the days they are in, once in 12 months, and not after a cancel.
 * One whose refund was started still counts, so the next press finishes it. Null when there is none.
 */
export function refundable(row: Own | null, now: Date) {
  if (!row || row.isBetaFree || row.state === "canceling" || !premiumAccess(row, +now)) return null;
  const {
      membershipCharges: charges,
      membershipRefunds: [last],
    } = row.user,
    [charge] = charges;
  if (!charge || wentBack(charge) || !covers(charge, now)) return null;
  return charge.refundIntent ||
    (!charges.some(({ refundIntent }) => refundIntent) && (!last || last.at <= yearBefore(now)))
    ? charge
    : null;
}

/** What went back when the payment for the days they are in did. A press that comes after it answers with this. */
export function refundedOf(row: Own | null, now: Date): Mine | null {
  const charge = row && !row.isBetaFree ? row.user.membershipCharges[0] : undefined;
  return charge && wentBack(charge) && covers(charge, now)
    ? { state: "refunded", cents: charge.cents, ...(premiumAccess(row, +now) && { stays: true as const }) }
    : null;
}

/** `refunds` says whether anything can go back at all. */
export function mineOf(row: Own | null, now: number, refunds: boolean): Mine {
  if (!row || !premiumAccess(row, now)) return { state: "none", before: !!row };
  if (row.isBetaFree) return { state: "free" };
  const until = endOf(row).toISOString(),
    at = new Date(now),
    charges = row.user.membershipCharges;
  const started = charges.some(charge => charge.refundIntent && covers(charge, at)) && { started: true as const };
  if (row.state === "canceling") return { state: "canceling", until, ...started };
  const back = refunds ? refundable(row, at) : null;
  const stays = !!back &&
    charges.some(charge => charge !== back && !wentBack(charge) && charge.periodEnd > at) && { stays: true as const };
  return {
    state: "paid",
    cents: charges[0]?.cents ?? 0,
    until,
    renews: row.state === "active",
    back: back?.cents ?? 0,
    ...started,
    ...stays,
  };
}

/** What a press writes, or null when it changes nothing: a second one, one that comes too late, or one with nothing to cancel. */
export function writtenBy(press: Press, row: Own, now: Date) {
  if (!premiumAccess(row, +now)) return null;
  // A payment that failed before the cancel still failed, so Keep doesn't promise a next one.
  if (press === "keep")
    return row.state === "canceling"
      ? ({ state: row.pastDueSince ? "past_due" : "active", cancelAt: null } as const)
      : null;
  // A free membership has no paid days to run out.
  if (row.isBetaFree) return { state: "ended", cancelAt: now } as const;
  if (row.state === "canceling") return null;
  // The days they have now, no fewer and no more: a failed payment can already have moved the period on past them.
  const end = endOf(row);
  return { state: "canceling", currentPeriodEnd: end, cancelAt: end } as const;
}
