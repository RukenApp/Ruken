import { systemClock, type Clock } from "../../lib/clock.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";

interface Root {
  auth: { production: boolean };
  hides?: ReadonlySet<Hidden>;
}

/**
 * The UTC day the live Privacy page first said that we email makers about their games and keep what they picked, with the owner's yes to
 * those lines. While it is null nobody on ruken.io sees the page, and nobody is emailed. A test holds it to `PRIVACY_CHANGED`.
 */
export const NOTICES_SINCE: string | null = "2026-12-28";

/** A preview is always open, because nobody real is there and its mail goes nowhere. */
export const noticesOpen = (root: Root, since: string | null = NOTICES_SINCE, clock: Clock = systemClock) =>
  !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));

/** The same for emails to players about their playtests and wishlist, and their card in Settings. */
export const PLAYER_EMAILS_SINCE: string | null = "2026-12-29";

export const playerEmailsOpen = (root: Root, since: string | null = PLAYER_EMAILS_SINCE, clock: Clock = systemClock) =>
  noticesOpen(root, since, clock);

/**
 * The same for emails about a new game from a maker they follow, with the owner's yes to the Privacy lines that say so. Nobody is told of
 * a game from before this day.
 */
export const FOLLOW_EMAILS_SINCE: string | null = "2026-12-31";

export const followEmailsOpen = (root: Root, since: string | null = FOLLOW_EMAILS_SINCE, clock: Clock = systemClock) =>
  noticesOpen(root, since, clock);

/** Which news a player is told of here: playtests and wishlists only while games that aren't out yet are in sight (src/lib/hidden.ts). */
export const playerNewsOpen = (root: Root, since?: string | null, clock?: Clock) => ({
  follows: followEmailsOpen(root, since, clock),
  early: !isOff(root, "early"),
});
