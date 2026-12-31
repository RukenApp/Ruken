// The consent record (spec slice 1, criterion 9; owner card 2026-12-11 22:55 UTC): the person's two choices, "Finds
// what breaks" (errors) and "Shows what people like" (analytics), and the day they made them, in the `rk_consent`
// cookie as `v2.<day>.<errors 0|1><analytics 0|1>`. Sign-in cookies need no yes, so they are not in it. V1's one yes
// (`v1.<day>`) said nothing about the two, so it reads as both off and the person is asked again; slice 3's notice and
// route gating build on this record.
//
// Once "Shows what people like" speaks of games too, an answer is saved as `v3`. A yes in a `v2` record was about screens only: it
// still counts for those, never for what happens in a game, and the card asks about it once more. A no in one stays a no. The version
// says which words the person read, so no day is compared, and a browser with a wrong clock isn't asked for ever.
//
// A yes to "Shows what people like" ends in `c` since its words name Cloudflare's visit counter too. A yes without it is from before:
// it stands for PostHog and never starts the counter.

export const CONSENT_COOKIE = "rk_consent";

/**
 * The UTC day the live pages and the switch "Shows what people like" first said what Ruken keeps of what happens in games, as
 * "2027-01-31", and no day before the one they go live. Null until they do. Set it in the commit that takes the marks off those words
 * and moves the pages' dates, and nowhere else: a test holds them together.
 */
export const COVERED_SINCE: string | null = null;

/** The person's two choices. Both are off until they say yes. */
export interface Choices {
  /** "Finds what breaks": the browser's error reports (Sentry). */
  errors: boolean;
  /** "Shows what people like": which screens people use (PostHog). */
  analytics: boolean;
  /** Set when that yes was given under words that name Cloudflare's visit counter. */
  visits?: true;
}

export interface Consent extends Choices {
  /** The day the choices were saved (UTC, `YYYY-MM-DD`), or null when there is no readable record. */
  day: string | null;
  /**
   * False while the cookie card has something to ask: there is no readable record, or its yes to "Shows what people like" is from before
   * that switch spoke of games. That yes counts for screens and not for what happens in a game.
   */
  answered: boolean;
}

const NONE: Consent = { errors: false, analytics: false, day: null, answered: false };
const RECORD = /^v([23])\.(\d{4}-\d{2}-\d{2})\.([01])([01])(c?)$/;
// A year, as the Cookies page says ("The others last a year, or until you turn them off here").
const A_YEAR_IN_SECONDS = 365 * 24 * 60 * 60;

/** The cookie's value from a whole Cookie header or `document.cookie`. */
function fromHeader(header: string): string | undefined {
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === CONSENT_COOKIE) return rest.join("=");
  }
  return undefined;
}

/**
 * Reads the record: give the cookie's value, or a whole Cookie header (`document.cookie` in the browser). No record,
 * V1's value and anything unreadable all read as both off.
 */
export function readConsent(
  value: string | null | undefined,
  header?: string,
  since: string | null = COVERED_SINCE,
): Consent {
  const raw = value ?? (header === undefined ? undefined : fromHeader(header));
  const found = RECORD.exec(raw ?? "");
  if (found === null) return NONE;
  const [, version, day = "", errors, analytics, visits] = found;
  const olderYes = since !== null && version === "2" && analytics === "1";
  return {
    errors: errors === "1",
    analytics: analytics === "1",
    day,
    answered: !olderYes,
    ...(analytics === "1" && visits ? { visits: true as const } : {}),
  };
}

/**
 * The record's value for these choices, saved on the given day. `before` is the record a change to "Finds what breaks" alone is made to:
 * a yes in it that still has to be asked about stays as it was, with its own day, and one from before the visit counter stays without it.
 */
export function consentValue(
  choices: Choices,
  at: Date,
  before?: Consent,
  since: string | null = COVERED_SINCE,
): string {
  const unasked = choices.analytics && before && !before.answered ? before.day : null;
  const version = since === null || unasked ? "v2" : "v3";
  const likes = !choices.analytics ? "0" : before?.analytics && !before.visits ? "1" : "1c";
  return `${version}.${unasked ?? at.toISOString().slice(0, 10)}.${choices.errors ? 1 : 0}${likes}`;
}

/** The whole cookie, for `document.cookie`: the whole site, a year, and only over https when the page is on https. */
export function consentCookie(value: string, secure: boolean): string {
  return `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${A_YEAR_IN_SECONDS}; SameSite=Lax${secure ? "; Secure" : ""}`;
}
