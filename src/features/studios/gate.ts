import { systemClock } from "../../lib/clock.ts";

/**
 * The UTC day the live Privacy page first said who is on a studio's team, as "2027-01-31". Null until it does, and that is the one gate:
 * in production nobody can start a studio, so nobody can be asked onto one. Set it only with the owner's yes to that line, in the commit
 * that moves `PRIVACY_CHANGED` to that day.
 */
export const STUDIOS_SINCE: string | null = null;
/** Whether people can start studios: from the start of that UTC day on. A preview is always open, because nobody real is there. */
export const studiosOpen = (root: { auth: { production: boolean } }, since: string | null = STUDIOS_SINCE, clock = systemClock) =>
  !root.auth.production || since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10);
