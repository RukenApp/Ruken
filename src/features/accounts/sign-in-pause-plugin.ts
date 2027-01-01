import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import type { RunInBackground } from "./ports.ts";
import { type AccountDatabase, accountBy } from "./repository.ts";
import type { Mailer } from "../../lib/server/mail.ts";
import type { Texter } from "../../lib/server/text.ts";
import { isEmail, signsInWith } from "./email.ts";
import { said, sendFailureCode, sendNotice } from "./notices.ts";
import {
  clearSignInFailures,
  recordWrongPassword,
  releaseSignInAttempt,
  reserveSignInAttempt,
  type SignInGuards,
} from "./sign-in-guards.ts";
import { messagesIn } from "./text-words.ts";

// The account-level pause on password sign-in: at most ten password guesses for one phone number
// inside an hour, and a wrong tenth pauses password sign-in for that number for an hour. The rules
// and the table are in sign-in-guards.ts; this plugin is the glue to better-auth's /sign-in/phone-number:
// - the "before" hook reserves the guess before better-auth checks the password, and refuses once
//   the address is paused or its ten guesses are used up. Reserving first, in one statement, is
//   what stops a burst of requests from many client addresses getting more than ten guesses;
// - the "after" hook settles the guess by the answer: a sign-in forgives everything, a 401 counts
//   as a wrong password (and may start the pause), anything else was not a guess and is given back.
//
// Someone with a phone and an email has ten guesses at each. One count for both would tell a stranger that the two belong to
// the same person: pause one, and see whether the other is paused.
//
// Nothing here may tell a stranger whether a number has an account: guesses are counted for any
// number typed in, and a number with no account is paused the same way and answered with the
// same words. When a pause starts for a number that does have an account, its owner is texted a
// notice. The text is sent after the answer is decided and is not waited for, so neither the status
// nor the time of the answer says whether the number has an account.
//
// The password reset is not paused: it is how a person who is locked out gets back in. (It also
// means someone can pause another person's password sign-in on purpose. That costs the victim a
// reset, and is the usual trade.)
//
// Until the carriers approve Ruken's numbers (plan step X5) the notice does not reach a real United States phone;
// the pause itself works either way, and the sign-in screen says so.

/** The error code (and its words) better-auth answers with while password sign-in is paused. */
export const SIGN_IN_PAUSED = "SIGN_IN_PAUSED";
export const SIGN_IN_PAUSED_MESSAGE =
  "Too many tries. Sign-in is paused for an hour for this number. You can reset your password now.";

const SIGN_IN_PATH = "/sign-in/phone-number";

export interface SignInPauseOptions {
  guards: SignInGuards;
  prisma: AccountDatabase;
  texter: Texter;
  mailer: Mailer;
  /** BETTER_AUTH_URL: the address the notice's link points at. */
  siteUrl: string;
  /** Called with a line of text when the notice could not be sent. Gets no number. */
  log: (message: string) => void;
  runInBackground: RunInBackground;
  /** No text goes out, so someone who typed a phone number hears by the email on their account. */
  emailOnly?: boolean;
  /** The language of the page that asked, for someone who never picked one. */
  language?: string;
}

/**
 * better-auth answers 401 at once for a number with no account, and only after checking the password for one that has an
 * account, so the time of the answer would tell a stranger which numbers have accounts. For a number with no account the
 * "before" hook checks the password against this hash, so both take the time of one check. It is a hash of random words
 * nobody kept, written out here because every request builds this plugin again, and making it there took a second hash.
 * The hook does not throw: the endpoint still answers its own 401 and the "after" hook still counts the guess.
 */
const NOBODYS_HASH =
  "be5db3f9f96c59e35fec41bbee94a6ac:600bdf1487e521459eea5fd7e09347f326d3ee08ab998b444ddb1e47fbcfce2d81a93d2e5e4f2f8389adef435df219f8489add08408cb9fe3286fcefdecbd5b0";

/** The number a sign-in request names, or undefined when the body has none (the endpoint's own checks refuse that). */
function numberOf(body: unknown): string | undefined {
  const number = (body as { phoneNumber?: unknown } | undefined)?.phoneNumber;
  return typeof number === "string" && number.trim() !== "" ? number : undefined;
}

export function signInPausePlugin(options: SignInPauseOptions): BetterAuthPlugin {
  const { guards, prisma, texter, mailer, siteUrl, log, runInBackground, emailOnly } = options;

  /** Tells the account's owner their password sign-in is paused. Never throws: it runs after the answer is decided. */
  async function sendPauseNotice(number: string): Promise<void> {
    try {
      const account = await accountBy(prisma, number);
      if (account === null) return;
      const to = emailOnly && !isEmail(number) ? signsInWith(account).email : number;
      if (!to) return;
      const w = await messagesIn(account.language, options.language);
      await sendNotice({ texter, mailer }, to, said(w.signInPaused, siteUrl, w.locale));
    } catch (error) {
      log(`sign-in pause notice not sent: ${sendFailureCode(error)}`);
    }
  }

  return {
    id: "sign-in-pause",
    hooks: {
      before: [
        {
          matcher: ctx => ctx.path === SIGN_IN_PATH,
          handler: createAuthMiddleware(async ctx => {
            const number = numberOf(ctx.body);
            if (number === undefined) return;
            // Even the right password is refused while paused, or ten guesses would still find it.
            const { allowed } = await reserveSignInAttempt(guards, number);
            if (!allowed) {
              throw new APIError("TOO_MANY_REQUESTS", {
                message: SIGN_IN_PAUSED_MESSAGE,
                code: SIGN_IN_PAUSED,
              });
            }
            const account = await accountBy(prisma, number);
            if (account === null) {
              const typed = (ctx.body as { password?: unknown } | undefined)?.password;
              await ctx.context.password.verify({
                hash: NOBODYS_HASH,
                password: typeof typed === "string" ? typed : "",
              });
            }
          }),
        },
      ],
      after: [
        {
          matcher: ctx => ctx.path === SIGN_IN_PATH,
          handler: createAuthMiddleware(async ctx => {
            const number = numberOf(ctx.body);
            const returned = ctx.context.returned;
            if (number === undefined || returned === undefined) return;

            if (!isAPIError(returned)) {
              // The password was right: whatever was counted before is forgiven.
              await clearSignInFailures(guards, number);
              return;
            }
            // 401 is better-auth's answer for a wrong password and for an unknown number alike. Other
            // errors (a bad body, a server error) are not guesses, so the reserved guess goes back.
            // Our own refusal never gets here: an error thrown by a "before" hook skips the "after" hooks.
            if (returned.statusCode !== 401) {
              await releaseSignInAttempt(guards, number);
              return;
            }
            const { pauseStarted } = await recordWrongPassword(guards, number);
            if (pauseStarted) runInBackground(() => sendPauseNotice(number));
          }),
        },
      ],
    },
  };
}
