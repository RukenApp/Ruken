import { systemClock, type Clock } from "../../lib/clock.ts";

/**
 * The UTC day notice texts open on ruken.io, as "2027-06-01". Null until the carriers have approved our numbers, the Privacy page says
 * what these texts are, answers from Ruken have texts to send (Slice 11b) TWILIO_AUTH_TOKEN is set on the Worker, both
 * Twilio services send what they receive to /webhooks/twilio, and the owner has said yes. Until then Settings doesn't
 * offer them there and none is sent. A STOP is heard, shut or open, from the day that token is set.
 */
export const NOTICE_TEXTS_SINCE: string | null = null;

/** A preview is always open, because nobody real is there and its texts go nowhere. */
export const noticeTextsOpen = (
  root: { auth: { production: boolean } },
  since: string | null = NOTICE_TEXTS_SINCE,
  clock: Clock = systemClock,
) => !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));
