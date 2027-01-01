import { systemClock } from "../../lib/clock.ts";

/**
 * The UTC day the live Privacy page first said who is on a studio's team, with the owner's yes to that line. While it is null nobody in
 * production can start a studio, so nobody can be asked onto one. `PRIVACY_CHANGED` is that day or later: a test holds them together.
 */
export const STUDIOS_SINCE: string | null = "2026-12-27";
/** Whether people can start studios: from the start of that UTC day on. A preview is always open, because nobody real is there. */
export const studiosOpen = (
  root: { auth: { production: boolean } },
  since: string | null = STUDIOS_SINCE,
  clock = systemClock,
) => !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));

/**
 * The UTC day the live Privacy page first said that a team sees who changed what, with the owner's yes to those lines. While it is null
 * nobody in production can be let edit a studio's games. A test holds it to `PRIVACY_CHANGED`, as it does the one above.
 */
export const EDITORS_SINCE: string | null = "2026-12-28";
/** Whether an Owner can let someone edit. A preview is always open. */
export const editorsOpen = (
  root: { auth: { production: boolean } },
  since: string | null = EDITORS_SINCE,
  clock = systemClock,
) => studiosOpen(root, since, clock);

/**
 * The UTC day the live Privacy page first said that Ruken keeps a game's history, and keys for helpers, with the owner's yes to those lines.
 * While it is null nothing is written down in production, and its pages, addresses and keys aren't there. A test holds it to `PRIVACY_CHANGED`.
 */
export const HISTORY_SINCE: string | null = "2026-12-28";
/** Whether a game's history is kept and shown, and helpers can have a key with a role. A preview is always open. */
export const historyOpen = (
  root: { auth: { production: boolean } },
  since: string | null = HISTORY_SINCE,
  clock = systemClock,
) => studiosOpen(root, since, clock);

/**
 * The UTC day the owner said yes to the Privacy lines on which studio someone uses, and what they do as it. The page is dated that day,
 * since it can't be dated after the yes. While it is null nobody in production can use Ruken as a studio. A test holds it to `PRIVACY_CHANGED`.
 */
export const USING_SINCE: string | null = "2026-12-31";
/** Whether someone can use Ruken as a studio they are on the team of. A preview is always open. */
export const usingOpen = (
  root: { auth: { production: boolean } },
  since: string | null = USING_SINCE,
  clock = systemClock,
) => studiosOpen(root, since, clock);
