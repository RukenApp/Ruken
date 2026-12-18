/** How long a failing membership stays a member. */
export const PAST_DUE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

/** The fields of a stored `PremiumMembership` that decide access. */
export interface AccessFields {
  readonly state: "active" | "canceling" | "past_due" | "ended";
  readonly isBetaFree?: boolean;
  readonly currentPeriodEnd: Date;
  readonly pastDueSince: Date | null;
}

/**
 * When a failing membership pauses if no payment goes through: seven days after the first failure,
 * or the period end if that is sooner. A row with no first failure recorded (it shouldn't happen:
 * the reducer always stamps one) keeps the period end, so a gap in the data never cuts access short.
 */
export function pastDuePausesAt(membership: AccessFields): Date {
  const periodEnd = membership.currentPeriodEnd.getTime();
  if (membership.pastDueSince === null) return new Date(periodEnd);
  return new Date(Math.min(membership.pastDueSince.getTime() + PAST_DUE_GRACE_MS, periodEnd));
}

/** Whether this membership makes its owner a member at `nowMs`. The end instant itself is already outside. */
export function premiumAccess(membership: AccessFields | null, nowMs: number): boolean {
  if (membership === null) return false;
  if (membership.isBetaFree) return membership.state === "active";
  switch (membership.state) {
    case "ended":
      return false;
    case "active":
    case "canceling":
      return nowMs < membership.currentPeriodEnd.getTime();
    case "past_due":
      return nowMs < pastDuePausesAt(membership).getTime();
  }
}
