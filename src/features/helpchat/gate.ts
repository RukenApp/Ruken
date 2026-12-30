import { systemClock, type Clock } from "../../lib/clock.ts";

/**
 * The UTC day the help chat opens on ruken.io, as "2027-06-01". Null until the Worker has a key for Claude, Our AI has a monthly
 * limit, the Privacy page says what the chat keeps and who reads it, the words of the Help job and tick name the Help room, somebody is
 * there to answer, and the owner has said yes. Until then Help doesn't offer it there, and it has no address.
 */
export const HELP_CHAT_SINCE: string | null = null;

/** A preview is always open, because nobody real is there and its helper is made up. */
export const helpChatOpen = (
  root: { auth: { production: boolean } },
  since: string | null = HELP_CHAT_SINCE,
  clock: Clock = systemClock,
) => !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));
