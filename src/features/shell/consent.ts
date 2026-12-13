// The consent record (spec slice 1, criterion 9; owner card 2026-12-11 22:55 UTC): the person's two choices, "Finds
// what breaks" (errors) and "Shows what people like" (analytics), and the day they made them, in the `rk_consent`
// cookie as `v2.<day>.<errors 0|1><analytics 0|1>`. Sign-in cookies need no yes, so they are not in it. V1's one yes
// (`v1.<day>`) said nothing about the two, so it reads as both off and the person is asked again; slice 3's notice and
// route gating build on this record.

export const CONSENT_COOKIE = "rk_consent";

/** The person's two choices. Both are off until they say yes. */
export interface Choices {
  /** "Finds what breaks": the browser's error reports (Sentry). */
  errors: boolean;
  /** "Shows what people like": which screens people use (PostHog). */
  analytics: boolean;
}

export interface Consent extends Choices {
  /** The day the choices were saved (UTC, `YYYY-MM-DD`), or null when there is no readable record. */
  day: string | null;
}

const NONE: Consent = { errors: false, analytics: false, day: null };
const V2 = /^v2\.(\d{4}-\d{2}-\d{2})\.([01])([01])$/;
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
export function readConsent(value: string | null | undefined, header?: string): Consent {
  const raw = value ?? (header === undefined ? undefined : fromHeader(header));
  const found = V2.exec(raw ?? "");
  if (found === null) return NONE;
  const [, day = "", errors, analytics] = found;
  return { errors: errors === "1", analytics: analytics === "1", day };
}

/** The record's value for these choices, saved on the given day. */
export function consentValue(choices: Choices, at: Date): string {
  return `v2.${at.toISOString().slice(0, 10)}.${choices.errors ? 1 : 0}${choices.analytics ? 1 : 0}`;
}

/** The whole cookie, for `document.cookie`: the whole site, a year, and only over https when the page is on https. */
export function consentCookie(value: string, secure: boolean): string {
  return `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${A_YEAR_IN_SECONDS}; SameSite=Lax${secure ? "; Secure" : ""}`;
}
