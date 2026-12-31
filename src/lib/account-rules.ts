// Shared by the account checks and the public explanation of their limits.
// While `ADULTS_ONLY` is on, as it is on ruken.io, ADULT_AGE stands in for both youngest ages (docs/superpowers/adults-only.md).
export const MIN_AGE = 13;
/** Quebec asks for an older age to make an account (owner 2026-12-23). */
export const MIN_AGE_QUEBEC = 14;
export const ADULT_AGE = 18;
/** Where people can join with a phone number, as the Terms say it, and where under-18s could join. */
export const YOUNGER_PLACES = "the United States and Canada";
export const DELETION_WAIT_DAYS = 14;
export const PENDING_MS = 10 * 60 * 1000;
export const WELCOME_BACK_MAX_AGE_SECONDS = 5 * 60;
export const CODE_LIFETIME_MS = 10 * 60_000;
export const KEY_UNUSED_DAYS = 90;
export const SESSION_SECONDS = 60 * 60 * 24 * 30;
export const STAFF_SESSION_SECONDS = 60 * 60 * 12;
