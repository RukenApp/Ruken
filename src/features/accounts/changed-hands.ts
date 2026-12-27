import type { MailMessage } from "../../lib/server/mail.ts";
import { type AccountDatabase, heldSince } from "./repository.ts";
import type { Texter } from "../../lib/server/text.ts";

// Where a forgot-password code goes. A phone number can change hands: its owner leaves the carrier and the number is
// given to a stranger. A code texted to that number would then let the stranger take over the account, so the number
// is checked first, where Twilio can say (United States numbers, once Twilio turns the check on). Where it cannot say,
// an account that has money in it gets its code at the email the member paid with, never at the number.

export interface ResetChannelDeps {
  db: AccountDatabase;
  texter: Texter;
  /** Whether the account has ever paid or been paid. Handed in from above: `accounts` sits below the features that know. */
  hasMoney(userId: string): Promise<boolean>;
}

export type ResetChannel = "text" | "email" | "help";
/** What became of one code: the way it went, or that it couldn't be sent. */
export type CodeWent = ResetChannel | "failed";

/**
 * 1. since is the newest of the account's sessions and its last confirmation, or only the confirmation when they also have an email to
 *    sign in with (`heldSince`);
 * 2. Twilio says the number did not change hands since then: text;
 * 3. Twilio cannot say and the account never touched money: text (locking out everyone who never paid would be worse);
 * 4. otherwise (changed hands, or cannot say with money): the email they sign in or pay with, or help when there is none.
 */
export async function resetChannel(
  deps: ResetChannelDeps,
  user: { id: string; phoneNumber: string; paperEmail: string | null },
): Promise<ResetChannel> {
  const since = await heldSince(deps.db, user);
  const hands = await deps.texter.changedHands(user.phoneNumber, since);
  if (hands === "no") return "text";
  if (hands === "cannot_say" && !(await deps.hasMoney(user.id))) return "text";
  return user.paperEmail === null ? "help" : "email";
}

/**
 * The code's email: for someone who joins or signs in with an address, and for a member whose number may have changed hands. The same
 * code joins, picks a new password, adds an address and says it's them before how they're paid is changed, so the line is true of all.
 */
export function resetCodeMessage(to: string, code: string): MailMessage {
  return {
    to,
    subject: "Your Ruken code",
    text: `Your Ruken code is ${code}. It shows us it's you, and it works for 10 minutes. Don't give it to anyone. If you didn't ask for it, you don't have to do anything.`,
  };
}
