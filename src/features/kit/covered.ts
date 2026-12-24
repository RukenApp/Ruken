import type { AppRoot } from "../../lib/server/root.ts";

/**
 * The UTC day the live Privacy page, the switch "Shows what people like" and Cookies first said what Ruken keeps of what a game
 * reports, as "2027-01-31", and no day before the one they go live. Null until they do. Set it in the commit that changes those words,
 * and nowhere else: a test holds the two together.
 */
export const COVERED_SINCE: string | null = null;

/** Whether an achievement, a stat or an event may be kept, and its maker asked for one. A preview is always open, because nobody real plays there. */
export const reportsOpen = (root: Pick<AppRoot, "auth">, since: string | null = COVERED_SINCE) => !root.auth.production || since !== null;

/** Whether a person said yes to events. A yes from before the switch spoke of them is not one, and nobody can tell for one of that same day. */
export const saidYesToEvents = ({ analytics, day }: { analytics: boolean; day: string | null }, since: string | null = COVERED_SINCE) =>
  analytics && day !== null && (since === null || day > since);
