import { SESSION_SECONDS } from "../../lib/account-rules.ts";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { phoneNumber } from "better-auth/plugins";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { RunInBackground } from "./ports.ts";
import {
  type AccountDatabase,
  accountBy,
  authAdapter,
  hasMoney,
  isTaken,
  signOutEverywhere,
  whoSignedIn,
} from "./repository.ts";
import { bannedPhoneKey } from "../../lib/server/keys.ts";
import type { Mailer } from "../../lib/server/mail.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { isMadeUpNumber, type Texter } from "../../lib/server/text.ts";
import { authLimitsPlugin } from "./auth-limits-plugin.ts";
import { resetChannel, type CodeWent } from "./changed-hands.ts";
import { CODE_TRIES } from "./codes.ts";
import { removeAllComputers } from "./computer-keys.ts";
import { WELCOME_BACK_COOKIE, WELCOME_BACK_MAX_AGE_SECONDS, type CookiePolicy } from "./cookies.ts";
import { restoreOnSignIn } from "./deletion.ts";
import { signInPausePlugin } from "./sign-in-pause-plugin.ts";
import { clearSignInFailures } from "./sign-in-guards.ts";
import { isEmail, namesOf, signsInWith, typedEmail } from "./email.ts";
import { noticeMail, said, sendFailureCode, sendNotice } from "./notices.ts";
import { sessionDetails } from "./session-label.ts";
import { messagesIn } from "./text-words.ts";

// better-auth at /api/auth, configured to fit the tables in prisma/schema/accounts.prisma:
// - ids come from Prisma's cuid2 defaults (`generateId: false`);
// - rate-limit counters go to the `RateLimit` table (better-auth's database storage).
//
// People sign in with a phone number or an email address, and both go through the phone plugin, in its `phoneNumber` field.
// So one set of limits, pauses, codes and tries holds for both, and an address can never be the way around one of them.
// Two places tell them apart: `authAdapter` (repository.ts) finds the account with that address, and `user.create` below
// keeps the address in `email`. better-auth's own email plugin can't check a code without also signing in or changing a
// password, which "Is it you?" and a new address in Settings both need.

/** The header that carries the client address into better-auth. Routes always overwrite it. */
export const CLIENT_IP_HEADER = "x-ruken-client-ip";

/**
 * Says that the person who asks for a code is signed in, and that the number is their own. Only our own server sets it
 * (accounts.ts), and the public route takes it off.
 */
export const SIGNED_IN_HEADER = "x-ruken-signed-in";

/**
 * Set by the public /api/auth route (forward.ts) on every request it passes on, overwriting any
 * copy the client sent. Our own forms call better-auth without it, so better-auth can tell a
 * request that came through a form (with its age step, its limits and its checks) from one that
 * came from outside.
 */
export const PUBLIC_ROUTE_HEADER = "x-ruken-public-route";

/**
 * The only /api/auth paths a request from outside may reach. Every form calls better-auth on the server, without the
 * header above, so nothing else needs to be public. The phone plugin's `verify` above all must stay out of reach: it
 * signs in whoever holds a code, so a code for a number that already has an account (a number that changed hands,
 * say) would open that account. Our own form calls it only when no account has the number (forms.ts).
 */
export const PUBLIC_AUTH_PATHS: readonly string[] = ["/ok", "/get-session", "/sign-out"];

const ONE_DAY_SECONDS = 60 * 60 * 24;
const TEN_MINUTES_SECONDS = 10 * 60;
/** Joining signs in too, and so does a new password. Either is known to them, or has its own message. */
const JUST_NOW_MS = 60_000;
const PASSWORD_LENGTHS = { min: 8, max: 128 };

export interface AuthOptions {
  prisma: AccountDatabase;
  production: boolean;
  hasMoney?: (id: string) => Promise<boolean>;
  /** BETTER_AUTH_SECRET: signs session cookies. */
  secret: string;
  /** What banned numbers are kept under, when `secret` was changed since. */
  lasting?: string;
  /** BETTER_AUTH_URL: the site's own origin, e.g. https://ruken.example. */
  baseURL: string;
  /** Sends every email: codes and notices for people who sign in with an address, and a reset code to the one a member pays with. */
  mailer: Mailer;
  /** Sends every text: codes through Twilio Verify, notices through Ruken's own numbers. */
  texter: Texter;
  cookies: CookiePolicy;
  /** Time for the rules that count recent events. Defaults to the system clock. */
  clock?: Clock;
  /** Where a text or mail that could not be sent is reported. Gets no number or address. Defaults to one console line. */
  log?: (message: string) => void;
  /** Told which way each reset code goes, before it has gone. Only someone who is signed in may hear it (credentials.ts). */
  resetGoes?: (way: Promise<CodeWent>) => void;
  /** The language of the page that asked. What goes out is in it, unless the person picked another. */
  language?: string;
  /** No text goes out for now. */
  emailOnly?: boolean;
  /** Where texts and mail sent after the answer run. Root supplies the Worker lifetime. */
  runInBackground?: RunInBackground;
}

export function createAuth(options: AuthOptions) {
  const { prisma, mailer, texter, cookies } = options;
  const clock = options.clock ?? systemClock;
  const log =
    options.log ??
    ((message: string): void => {
      console.warn(message);
    });
  const runInBackground: RunInBackground =
    options.runInBackground ??
    (task => {
      void task();
    });
  const cookiePrefix = cookies.secure ? "__Host-" : "";
  // The sign-in pause and the per-number limits key their rows by a hash of the number made with
  // this secret, so a copy of the database does not show which numbers were tried (phone.ts, hashNumber).
  const guards = { db: prisma, clock, secret: options.secret };

  /**
   * Sends a text or a mail after the answer. Why not wait for it: only real accounts get one, so an answer
   * that waited for Twilio or the mail server would come back measurably later for a number with an account,
   * and the form would tell a stranger who has one. A failed send is logged by its code only, never
   * the error's message, which can hold the number or address (sendFailureCode).
   */
  function sendLater(what: string, send: () => Promise<unknown>): void {
    runInBackground(async () => {
      try {
        await send();
      } catch (error) {
        log(`${what} not sent: ${sendFailureCode(error)}`);
      }
    });
  }

  /**
   * The code's email: for someone who joins or signs in with an address, and for a member whose number may have changed hands. The same
   * code joins, picks a new password, adds an address and says it's them before how they're paid is changed, so the line is true of all.
   */
  const codeMail = async (to: string, code: string, picked?: string | null) => {
    const w = await messagesIn(picked, options.language);
    return noticeMail(to, { ...said(w.code, code, w.locale), code });
  };

  /**
   * A sign-up code. A number nobody has gets the code, through Twilio Verify. A number that already has an account
   * gets no code at all (a code that could never work would be worse than none) and one text that says so instead;
   * the form asks for both the same way, so the answer, its time and its limits are the same (audit 6). Until the
   * carriers approve Ruken's numbers that text does not reach a real United States phone, and the code screen's "No
   * text?" line is what the person has. A banned number is told the same as one with an account. An address gets the same two
   * as emails.
   */
  async function sendSignUpCode(number: string, code: string): Promise<void> {
    if (await isTaken(prisma, number, bannedPhoneKey(options.lasting ?? options.secret))) {
      const w = await messagesIn((await accountBy(prisma, number))?.language, options.language);
      await sendNotice({ texter, mailer }, number, said(w.already, options.baseURL, w.locale));
    } else if (isEmail(number)) {
      await mailer.send(await codeMail(number, code));
    } else {
      await texter.sendCode(number, code, (await messagesIn(null, options.language)).locale);
    }
  }

  /**
   * A reset code: to the address they signed in with, or for a number by text, to an email of theirs, or held for help
   * (changed-hands.ts). Answers which.
   */
  async function sendResetCode(number: string, code: string): Promise<CodeWent> {
    const account = await accountBy(prisma, number);
    if (account === null) return "failed";
    if (isEmail(number))
      return (await mailer.send(await codeMail(number, code, account.language))) ? "email" : "failed";
    if (account.phoneNumber === null) return "failed";
    const inbox = signsInWith(account).email ?? account.paperEmail;
    const channel = await resetChannel(
      { db: prisma, texter, hasMoney: options.hasMoney ?? (id => hasMoney(prisma, id)) },
      { id: account.id, phoneNumber: account.phoneNumber, paperEmail: inbox },
    );
    if (channel === "text")
      return (await texter.sendCode(number, code, (await messagesIn(account.language, options.language)).locale)).sent
        ? "text"
        : "failed";
    if (channel === "email" && inbox !== null)
      return (await mailer.send(await codeMail(inbox, code, account.language))) ? "email" : "failed";
    // The number may have changed hands and there is no email to send to. No number in the line.
    log("reset held for help");
    return "help";
  }

  /**
   * Tells the owner by email of a sign-in on a kind of device, or in a country, where they were not signed in. A right password that
   * somebody else has is quiet otherwise.
   */
  async function tellOfSignIn({
    id,
    userId,
    userAgent,
    createdAt,
  }: {
    id: string;
    userId: string;
    userAgent?: string | null;
    createdAt: Date;
  }) {
    const account = await whoSignedIn(prisma, userId, id);
    if (!account) return;
    // By the time better-auth put on the session, as it did on these.
    const justNow = [account.createdAt, ...account.accounts.map(({ updatedAt }) => updatedAt)];
    if (justNow.some(at => createdAt.getTime() - at.getTime() < JUST_NOW_MS)) return;
    const { email } = signsInWith(account),
      to = email ?? account.paperEmail,
      { device, place } = sessionDetails(userAgent ?? null),
      kind = (label: string | null) => {
        const one = sessionDetails(label);
        return one.device + one.place.split(", ").at(-1);
      };
    if (!to || account.sessions.some(one => kind(one.userAgent) === kind(userAgent ?? null))) return;
    const w = await messagesIn(account.language, options.language),
      { newSignIn } = w,
      where = [newSignIn.device[device], place].filter(Boolean).join(", ");
    await mailer.send(
      noticeMail(to, said({ ...newSignIn, body: site => newSignIn.body(site, where) }, options.baseURL, w.locale)),
    );
  }

  return betterAuth({
    appName: "Ruken",
    baseURL: options.baseURL,
    basePath: "/api/auth",
    secret: options.secret,
    database: authAdapter(prisma),
    // Only our own origin may call the auth endpoints with cookies (CSRF protection), and only paths
    // on it are accepted as a `callbackURL`.
    trustedOrigins: [new URL(options.baseURL).origin],
    telemetry: { enabled: false },
    logger: { disabled: true },

    // Codes are kept as plain text in `Verification.value` for ten minutes: the phone plugin has no option to hash
    // them. A code works for ten minutes and allows three tries, and a copy of the table is a copy of codes that have
    // mostly run out already.

    // better-auth's own email sign-up and sign-in stay off: an address goes through the phone plugin (see the top). better-auth
    // still reads this block for its password rules and for what happens after a forgot-password reset.
    emailAndPassword: {
      enabled: false,
      minPasswordLength: PASSWORD_LENGTHS.min,
      maxPasswordLength: PASSWORD_LENGTHS.max,
      // A reset signs every device out, and does not sign anyone in.
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        // better-auth signs every device out and then saves the new password, so a device could get in with the old one in
        // between. It calls this after both, so everyone is signed out once more. Nothing here may throw: the answer would
        // be 500, though the password did change, and the steps after it would be skipped.
        try {
          await signOutEverywhere(prisma, user.id);
        } catch {
          log("devices not signed out again after a reset");
        }
        // A reset also ends every computer's key, on its own try so a failure here never stops the signing out.
        try {
          await removeAllComputers(prisma, user.id);
        } catch {
          log("computer keys not removed after a reset");
        }
        // Someone with a number and an address hears it at both, so a thief who has one of them can't hide it from the other.
        for (const name of namesOf(
          signsInWith({ ...user, phoneNumber: (user as { phoneNumber?: string | null }).phoneNumber ?? null }),
        )) {
          try {
            // A finished reset lifts the sign-in pause: the person has just proved the account is theirs.
            await clearSignInFailures(guards, name);
          } catch {
            log("sign-in pause not lifted after a reset");
          }
          sendLater("password changed notice", async () => {
            const w = await messagesIn((user as { language?: string | null }).language, options.language);
            await sendNotice({ texter, mailer }, name, said(w.passwordChanged, options.baseURL, w.locale));
          });
        }
      },
    },

    user: {
      additionalFields: {
        // Read so the request hook can treat an account that is waiting to be deleted, or gone, as
        // signed out (sessionInfo). Never set by a request. Without this field every account would
        // read as not `active`, and everyone would be signed out.
        status: { type: "string", required: false, input: false },
        // Read for the notice of a new password. Settings saves it (accounts.ts).
        language: { type: "string", required: false, input: false },
      },
    },

    session: {
      expiresIn: SESSION_SECONDS,
      updateAge: ONE_DAY_SECONDS,
      // No cookie cache: every request checks the Session row, so signing out or revoking a
      // session takes effect at once.
      cookieCache: { enabled: false },
    },

    rateLimit: {
      enabled: true,
      storage: "database",
      // Per client address (better-auth keys every rule by IP and path). Paths are relative to
      // /api/auth. The limits that count per number are in auth-limits-plugin.ts.
      // Keep every window under a day: RATE_LIMIT_ROWS_KEPT_MS in rate-limit.ts.
      customRules: {
        // The per-number plugin allows 5 a minute for one number from one client. This wider
        // per-client backstop still stops one client trying many numbers quickly, while people
        // behind one shared address (a campus, a mobile carrier) do not lock each other out.
        "/sign-in/phone-number": { window: 60, max: 30 },
        // A client's sign-up starts, which cost a text each.
        "/phone-number/send-otp": { window: 60 * 60, max: 5 },
        "/phone-number/request-password-reset": { window: 60 * 60, max: 10 },
        // The phone plugin brings its own limit for every /phone-number path (10 a minute per client) and applies it
        // wherever no rule is named here, counting requests from outside that are answered 404. Switched off for
        // `verify`, so that posts from outside cannot make the sign-up code read differently for a number with an
        // account (which never goes through `verify`) and one without.
        "/phone-number/verify": false,
        // Keep it to what a person retyping a password needs. The sign-up code has no rule here: the sign-up form
        // counts every code typed per client itself (forms.ts), so a number with an account and one without are
        // refused at the same try.
        "/phone-number/reset-password": { window: 15 * 60, max: 10 },
        // The password change on the account page checks the current password first (credentials.ts, with the
        // per-number limits); this is the per-client backstop under it.
        "/change-password": { window: 15 * 60, max: 10 },
      },
    },

    advanced: {
      database: { generateId: false },
      // Our cookie names are exact (cookies.ts), so better-auth must not add its own __Secure- prefix.
      useSecureCookies: false,
      cookies: {
        session_token: { name: cookies.sessionCookieName },
        session_data: { name: `${cookiePrefix}rk_session_data` },
        dont_remember: { name: `${cookiePrefix}rk_dont_remember` },
        account_data: { name: `${cookiePrefix}rk_account_data` },
      },
      defaultCookieAttributes: { secure: cookies.secure, httpOnly: true, sameSite: "lax", path: "/" },
      // The route copies SvelteKit's getClientAddress() into this header and drops any copy
      // the client sent, so a visitor cannot pick their own rate-limit bucket.
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
    },

    plugins: [
      // The limits that count per phone number. First, so a refused request does not use up one of
      // the number's ten password guesses.
      authLimitsPlugin({
        limiter: createRateLimiter(prisma, clock),
        secret: options.secret,
        clientIpHeader: CLIENT_IP_HEADER,
        signedInHeader: SIGNED_IN_HEADER,
      }),
      // Ten wrong passwords for one number pause password sign-in for that number for an hour.
      signInPausePlugin({
        guards,
        prisma,
        texter,
        mailer,
        siteUrl: options.baseURL,
        log,
        runInBackground,
        emailOnly: options.emailOnly,
        language: options.language,
      }),
      // better-auth makes and checks every code (six digits, ten minutes, three tries); Twilio Verify only carries it.
      // `sendOTP` and `sendPasswordResetOTP` hand the send on and return at once.
      phoneNumber({
        otpLength: 6,
        expiresIn: TEN_MINUTES_SECONDS,
        allowedAttempts: CODE_TRIES,
        phoneNumberValidator: number =>
          isEmail(number)
            ? typedEmail(number, options.production) === number
            : /^\+[0-9]{8,15}$/.test(number) && (options.production || isMadeUpNumber(number)),
        sendOTP: ({ phoneNumber: number, code }) => {
          sendLater("sign-up code", () => sendSignUpCode(number, code));
          return Promise.resolve();
        },
        sendPasswordResetOTP: ({ phoneNumber: number, code }) => {
          const { promise, resolve } = Promise.withResolvers<CodeWent>();
          options.resetGoes?.(promise);
          sendLater("reset code", async () => {
            try {
              resolve(await sendResetCode(number, code));
            } catch (error) {
              resolve("failed");
              throw error;
            }
          });
          return Promise.resolve();
        },
        signUpOnVerification: {
          // better-auth cannot make a user without an email, so each gets one that can never be real (`.invalid`,
          // RFC 2606) and that nothing mails.
          getTempEmail: () => `${crypto.randomUUID()}@${options.production ? "phone" : "preview"}.ruken.invalid`,
          getTempName: () => "Player",
        },
      }),
    ],

    hooks: {
      // Everything else is for our own forms, which call better-auth on the server without the public-route header.
      before: createAuthMiddleware(ctx => {
        if (ctx.headers?.get(PUBLIC_ROUTE_HEADER) == null) return Promise.resolve();
        if (!PUBLIC_AUTH_PATHS.includes(ctx.path)) throw new APIError("NOT_FOUND");
        return Promise.resolve();
      }),
    },

    databaseHooks: {
      user: {
        create: {
          // Someone who joined with an address: the code they typed proved it, and they have no number.
          before: user => {
            const { phoneNumber: name } = user as { phoneNumber?: string | null };
            if (name == null || !isEmail(name)) return Promise.resolve();
            return Promise.resolve({
              data: { ...user, email: name, emailVerified: true, phoneNumber: null, phoneNumberVerified: false },
            });
          },
        },
      },
      session: {
        create: {
          // Signing in within 14 days of asking to delete the account undoes it. The next page then says "Welcome
          // back" once, through a short-lived flag cookie that only the server reads (src/routes/+layout.server.ts).
          // After the 14 days nothing is restored and the account stays signed out (handle.ts).
          after: async (session, context) => {
            if (await restoreOnSignIn(prisma, clock, session.userId)) {
              context?.setCookie(WELCOME_BACK_COOKIE, "1", {
                path: "/",
                maxAge: WELCOME_BACK_MAX_AGE_SECONDS,
                sameSite: "lax",
                secure: cookies.secure,
                httpOnly: true,
              });
            }
            sendLater("new sign-in notice", () => tellOfSignIn(session));
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** What the request hook needs from a signed-in session. */
export interface SessionInfo {
  sessionId: string;
  userId: string;
  /** `User.status`. Only an `active` account counts as signed in. */
  userStatus: string;
  /** The refreshed session cookie better-auth sent back, to copy onto the response. */
  setCookies?: string[];
}

/**
 * The signed-in session for these request headers, in the shape the hook needs, or null.
 *
 * Once a session is a day old (`updateAge`), better-auth extends it by 30 days and answers with a
 * new session cookie. `returnHeaders` keeps that Set-Cookie line instead of dropping it, and the
 * hook copies it onto the page (30 days, rolling). Without it the browser would forget the cookie
 * 30 days after sign-in while the database row lived on.
 */
export async function sessionInfo(auth: Auth, headers: Headers): Promise<SessionInfo | null> {
  const { headers: answer, response: result } = await auth.api.getSession({ headers, returnHeaders: true });
  if (result === null) return null;
  const setCookies = answer.getSetCookie();
  return {
    sessionId: result.session.id,
    userId: result.user.id,
    userStatus: result.user.status ?? "",
    ...(setCookies.length === 0 ? {} : { setCookies }),
  };
}
