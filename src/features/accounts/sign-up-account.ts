import type { Clock } from "../../lib/clock.ts";
import { type AccountDatabase, saveCredential } from "./repository.ts";
import { hashNumber } from "./phone.ts";

// The last step of sign-up. better-auth's `verify` makes the user (a number, confirmed) and a session when the code is
// right, and knows nothing of the password or the age the person gave on the first screen. This turns that user into
// an account that can sign in.

export interface MakeAccountDeps {
  db: AccountDatabase;
  clock: Clock;
  /** BETTER_AUTH_SECRET, the key for the kept sign-up's hashes. */
  secret: string;
}

/**
 * Gives the new user the password and the 18th birthday this browser kept, and the time the code proved the number, in
 * one transaction; then every browser's kept sign-up for the number is forgotten. The age is written only where none is
 * set yet, as `setBirthDate` writes it. Answers whether they wait to be let in, as they do without a good invite.
 */
export async function makeAccount(
  deps: MakeAccountDeps,
  input: {
    userId: string;
    number: string;
    passwordHash: string;
    adultOn: Date;
    /** What their link said, "" without one. Left out while anyone can join. */ invite?: string | null;
  },
): Promise<boolean> {
  return await saveCredential(deps.db, input, hashNumber(input.number, deps.secret), new Date(deps.clock.epochMs()));
}

export { removeHalfMadeAccount } from "./repository.ts";
