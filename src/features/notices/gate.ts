import { systemClock, type Clock } from "../../lib/clock.ts";

/**
 * The UTC day the live Privacy page first said that we email makers about their games and keep what they picked, with the owner's yes to
 * those lines. While it is null nobody on ruken.io sees the page, and nobody is emailed. A test holds it to `PRIVACY_CHANGED`.
 */
export const NOTICES_SINCE: string | null = "2026-12-28";

/** A preview is always open, because nobody real is there and its mail goes nowhere. */
export const noticesOpen = (root: { auth: { production: boolean } }, since: string | null = NOTICES_SINCE, clock: Clock = systemClock) =>
  !root.auth.production || since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10);
