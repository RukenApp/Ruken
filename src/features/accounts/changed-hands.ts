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

/**
 * 1. since is the newest of the account's sessions and its last confirmation;
 * 2. Twilio says the number did not change hands since then: text;
 * 3. Twilio cannot say and the account never touched money: text (locking out everyone who never paid would be worse);
 * 4. otherwise (changed hands, or cannot say with money): the email the member pays with, or help when there is none.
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

/** The reset code's email, for a member whose number may have changed hands. Sent to the email they paid with. */
export function resetCodeMessage(to: string, code: string): MailMessage {
  return {
    to,
    subject: "Your Ruken code",
    text: `Your code to choose a new password is ${code}. It works for 10 minutes.`,
  };
}
