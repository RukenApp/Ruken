import { pastDuePausesAt, premiumAccess, type AccessFields } from "./access.ts";

/** What a person reads about their own membership in Settings. `until` is the moment they stop being a member. */
export type Mine =
  | { state: "free" }
  /** `cents` is what they last paid, or 0 when no payment is kept. A payment that failed leaves nothing to renew on `until`. */
  | { state: "paid"; cents: number; until: string; renews: boolean }
  | { state: "canceling"; until: string }
  /** `before` says they were a member once. */
  | { state: "none"; before: boolean };
export type Press = "cancel" | "keep";

export interface Own extends AccessFields {
  user: { membershipCharges: { cents: number }[] };
}

const endOf = (row: AccessFields) => row.state === "past_due" ? pastDuePausesAt(row) : row.currentPeriodEnd;

export function mineOf(row: Own | null, now: number): Mine {
  if (!row || !premiumAccess(row, now)) return { state: "none", before: !!row };
  if (row.isBetaFree) return { state: "free" };
  const until = endOf(row).toISOString();
  if (row.state === "canceling") return { state: "canceling", until };
  return { state: "paid", cents: row.user.membershipCharges[0]?.cents ?? 0, until, renews: row.state === "active" };
}

/** What a press writes, or null when it changes nothing: a second one, one that comes too late, or one with nothing to cancel. */
export function writtenBy(press: Press, row: Own, now: Date) {
  if (!premiumAccess(row, +now)) return null;
  // A payment that failed before the cancel still failed, so Keep doesn't promise a next one.
  if (press === "keep") return row.state === "canceling" ? { state: row.pastDueSince ? "past_due" : "active", cancelAt: null } as const : null;
  // A free membership has no paid days to run out.
  if (row.isBetaFree) return { state: "ended", cancelAt: now } as const;
  if (row.state === "canceling") return null;
  // The days they have now, no fewer and no more: a failed payment can already have moved the period on past them.
  const end = endOf(row);
  return { state: "canceling", currentPeriodEnd: end, cancelAt: end } as const;
}
