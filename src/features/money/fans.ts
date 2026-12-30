import { Temporal } from "@js-temporal/polyfill";
import { systemClock } from "../../lib/clock.ts";
import { monthOfDay, type Day, type Month } from "./calendar.ts";
import { rulesFor } from "./rules.ts";

// Bring a fan: a maker's own link to the join page, and half of what a fan adds to the makers' pool for their first 12 months.
// What a payment brings is worked out with the month (`bringerOf`). The rows are in `store/fans.ts`.

/**
 * The UTC day the live Privacy page first said `Who brought you`, as "2027-01-31". Null until it does, and that is the one gate for
 * the links, what is kept of them, and every line that speaks of them. Set it only with the owner's yes, in the commit that moves
 * `PRIVACY_CHANGED` to that day and `OWNER_READ` to the time of the yes. A test holds them together.
 */
export const FANS_SINCE: string | null = null;
/** Whether makers have links that bring them fans: from the start of that UTC day on. A preview is always open, because nobody real is there. */
export const fansOpen = (
  root: { auth: { production: boolean } },
  since: string | null = FANS_SINCE,
  clock = systemClock,
) => !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));

/** The first day on which a payment of theirs doesn't count for whoever brought them, from the day of their first one. */
export const fanEnds = (firstPaid: Day): Day =>
  Temporal.PlainDate.from(firstPaid)
    .add({ months: rulesFor(monthOfDay(firstPaid)).fanMonths })
    .toString();

/** What a maker sees of the fans they brought: how many and how much, and never who. */
export interface Fans {
  studio: string;
  /** The Ruken address in their link. Null while the link brings nobody: no game of theirs is out, or their own page is down. */
  handle: string | null;
  count: number;
  /** What the fans brought in each month whose statement was made, the newest first. */
  months: { month: Month; cents: number }[];
  /** The day the 12 months of the fan who paid first end, of those that still count. Null when nobody's have started. */
  ends: Day | null;
  /** How many fans' 12 months are over. */
  ended: number;
}
