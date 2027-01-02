import { isEasyPassword } from "./easy-password.ts";
import { credentials } from "./credentials.ts";
import { sessionLabel } from "./session-label.ts";
import type { Settings } from "./settings.ts";
import { isSignInPausedFor } from "./sign-in-guards.ts";
import { systemClock } from "../../lib/clock.ts";
import { isOff } from "../../lib/hidden.ts";
import type { AppRoot as Root } from "../../lib/server/root.ts";
import { createRateLimiter, placeOf } from "../../lib/server/rate-limit.ts";
import { bannedPhoneKey } from "../../lib/server/keys.ts";
import { isMadeUpNumber } from "../../lib/server/text.ts";
import {
  accountBy,
  birthdayOf,
  database,
  detailsOf,
  helperKeysOf,
  inviteOpen,
  isWaiting,
  joinWithInvite,
  removeHelperKey,
  repository,
  standingRows,
  stopWaiting,
} from "./repository.ts";
import {
  DELETION_WAIT_DAYS,
  requestDeletion,
  restoreOnSignIn,
  purgeDueAccounts,
  type LeaverMoney,
  type PurgeDeps,
} from "./deletion.ts";
import { createAuth, sessionInfo, CLIENT_IP_HEADER, SIGNED_IN_HEADER } from "./auth.ts";
import type { CodeWent } from "./changed-hands.ts";
import { cookiePolicy } from "./cookies.ts";
import { createParentAsks, readParentAskLimits } from "./parent-asks.ts";
import { DiditAgeVerifier } from "./didit.ts";
import { FakeAgeVerifier } from "./fake-age-check.ts";
import { COUNTRIES, countryOf, minAgeIn, regionSetsAge } from "./countries.ts";
import { typedNumber, hashNumber } from "./phone.ts";
import { isEmail, namesOf, signsInWith, typedEmail } from "./email.ts";
import { said, sendFailureCode, sendNotice } from "./notices.ts";
import { messagesIn } from "./text-words.ts";
import { ageBand, ageCheck, isAdultOn, type BirthDate } from "./age.ts";
import { keepPending, takePending } from "./pending-sign-up.ts";
import { isKnownAdult } from "./birthday.ts";
import { ADULT_AGE } from "../../lib/account-rules.ts";
import { makeAccount, removeHalfMadeAccount } from "./sign-up-account.ts";
import * as computers from "./computer-keys.ts";

export * from "./accounts.browser.ts";
export { textCountryOpenThenForget } from "./opening-text.ts";
export { fitText, messagesIn } from "./text-words.ts";
export { saidReason } from "./standing.ts";
export { FACE, faceOf } from "./face.ts";
export { tellLetIn } from "./let-in.ts";
export { tellOwner } from "./tell-owner.ts";
export {
  emptyEditions,
  forgetOldSignInTries,
  roleFor,
  closable,
  closeForGood,
  closeStudio,
  stopUsing,
  heldAt,
  lockComputers,
  mayOwn,
  maySendFor,
  heldParts,
  livesQuiet,
  moveEdits,
  moveSends,
  NEWS_WAITS,
  noFiles,
  notForGood,
  notLive,
  quietTeam,
  selvesOf,
  selvesOfAll,
  facesOf,
  staffRolesOf,
  startPurge,
  stopSelling,
  stopSends,
  teamsOf,
  undoHold,
  undoStrike,
  unsendEditions,
  unsign,
  voicesOf,
  type StandingRefusal,
  stopWaiting,
} from "./repository.ts";
export * from "./cookies.ts";
export { editsAs, isTheirs, keptRole, ownsAs, roleOf, type Team, type TeamRole } from "./teams.ts";
export * from "./forward.ts";
export { PUBLIC_AUTH_PATHS, CLIENT_IP_HEADER, PUBLIC_ROUTE_HEADER } from "./auth.ts";
export { purgePreviewAccounts } from "./deletion.ts";
export { outcomes, type AgeOutcome } from "./age-check.ts";
export { keyPlays, placeWarning, placeWords, WORDS as COMPUTER_WORDS } from "./computer-keys.ts";
export { MAX_HELPER_KEYS, scopedTeams, type HelperKeyRow, type Scope } from "./helper-keys.ts";
export { newBrowserValue, PENDING_MS } from "./pending-sign-up.ts";
export { ageBand, isAdultOn, isOldEnough } from "./age.ts";
export { inboxOf, maskedEmail } from "./email.ts";
export { setBirthDate, isKnownAdult } from "./birthday.ts";
export { typedNumber, shownAs } from "./phone.ts";
export type { ParentChoice, ParentPage } from "./parent-asks.ts";
export type { HeldSession, WaitingSession } from "./ports.ts";

/** Codes one place can ask for in half a day to join with an email. The limiter keeps nothing longer than a day. */
const EMAIL_SIGN_UPS = { max: 10, windowMs: 12 * 60 * 60_000 };

/** Strikes and suspensions. */
export const standing = (db = database(), clock = systemClock) => standingRows(db, clock);

async function codeFailure(response: Response) {
  const { code } = await response.json().catch(() => ({}));
  if (response.status === 429 || code === "TOO_MANY_ATTEMPTS") return "many" as const;
  if (code === "OTP_EXPIRED" || code === "OTP_NOT_FOUND") return "old" as const;
  return code === "INVALID_OTP" ? ("wrong" as const) : ("failed" as const);
}

export function accountsOf(root: Root, db = database(), clock = systemClock, request?: Request) {
  const rows = repository(db, clock);
  const limiter = createRateLimiter(db, clock);
  const deps = { prisma: db, clock, limiter };
  const { secret, baseURL, production, lasting = secret } = root.auth;
  const pending = { db, clock, secret };
  const verifier = production ? new DiditAgeVerifier(root.ageCheck, clock) : new FakeAgeVerifier();
  let instance: ReturnType<typeof createAuth> | undefined;
  let resetWent: Promise<CodeWent> | null = null;
  function auth() {
    if (!secret) throw new Error("Authentication unavailable");
    return (instance ??= createAuth({
      ...root.auth,
      prisma: db,
      clock,
      texter: root.texter,
      mailer: root.mailer,
      cookies: cookiePolicy(baseURL),
      runInBackground: root.runInBackground,
      emailOnly: isOff(root, "phone"),
      resetGoes: way => {
        resetWent = way;
      },
      language: root.language,
    }));
  }
  function postPhone(
    path: "send-otp" | "verify" | "request-password-reset" | "reset-password" | "signin",
    address: string,
    body: object,
    signedIn = false,
  ) {
    return auth().handler(
      new Request(
        new URL(path === "signin" ? "/api/auth/sign-in/phone-number" : "/api/auth/phone-number/" + path, baseURL),
        {
          method: "POST",
          headers: {
            ...(request && { "user-agent": sessionLabel(request, root.placeOf(request)) }),
            "content-type": "application/json",
            origin: new URL(baseURL).origin,
            [CLIENT_IP_HEADER]: address,
            ...(signedIn && { [SIGNED_IN_HEADER]: "1" }),
          },
          body: JSON.stringify(body),
        },
      ),
    );
  }
  /**
   * Work that must reach its end once it has begun, even when the person closes the sheet and the browser drops the request.
   * The right code makes the account and the password is saved after it, so stopping between them would leave half an account.
   */
  function finishAnyway<T>(work: () => Promise<T>) {
    return new Promise<T>((done, failed) => root.runInBackground(() => work().then(done, failed)));
  }
  /** Tells one number or address something about its account, after the answer has gone. */
  function tell(to: string, what: "deleting" | "onList", language: string | null = null) {
    root.runInBackground(async () => {
      try {
        const w = await messagesIn(language, root.language);
        await sendNotice(root, to, said(w[what], baseURL, w.locale));
      } catch (error) {
        console.warn("Account notice failed", what, sendFailureCode(error));
      }
    });
  }
  async function checkSignUp(
    number: string,
    browser: string,
    code: string,
    address: string,
    country = "",
    invite = "",
  ) {
    if (!(await limiter.hit(`api:signup:${placeOf(address)}`, { max: 10, windowMs: 900_000 })).allowed)
      return "many" as const;
    const kept = await takePending(pending, { number, browser });
    // One begun just before Ruken became 18+ starts over, and is told how old they need to be.
    if (kept && root.adultsOnly && !isAdultOn(kept.adultOn, clock)) return "old" as const;
    if (!kept || (await rows.isTaken(number, bannedPhoneKey(lasting)))) return "old" as const;
    return finishAnyway(async () => {
      const response = await postPhone("verify", address, { phoneNumber: number, code });
      if (!response.ok) return await codeFailure(response);
      const { user } = await response.json();
      let waits: boolean;
      try {
        waits = await makeAccount(pending, {
          userId: user.id,
          number,
          ...kept,
          invite: root.inviteOnly ? invite : null,
        });
      } catch {
        await removeHalfMadeAccount(db, user.id);
        return "failed" as const;
      }
      // By email alone: a text is paid for, and the page they are on says the same.
      if (waits && root.inviteOnly && isEmail(number)) tell(number, "onList");
      return { ...(await joined(response, user.id, kept.adultOn)), waits };
    });
    async function joined(response: Response, userId: string, adultOn: Date) {
      if (!isEmail(number)) root.runInBackground(() => root.texter.codeUsed(number));
      const adult = isAdultOn(adultOn, clock);
      // Kept at once where no state is asked for, so the right help line shows even if they leave before "About you", which
      // asks again. The account is theirs whether this works or not.
      if (adult && countryOf(country)?.emailOnly)
        await rows.savePlace(userId, country, null, secret).catch(() => "failed");
      return { cookies: response.headers.getSetCookie(), adult };
    }
  }
  /**
   * What the form says somebody signs in with, written one way: the address when it has one, else the number. Null when it can't be
   * one. From here on both are called `number`: every limit, code and pause below holds for either (auth.ts).
   */
  /** Phone sign-in is off: nobody joins with a number, and none gets a text. Someone who has one can still sign in with it and their password. */
  const emailOnly = isOff(root, "phone");
  const nameOf = ({ country, phone, email }: { country: string; phone: string; email?: string }) =>
    email ? typedEmail(email, production) : typedNumber(country, phone);
  return {
    auth,
    clock,
    nameOf,
    credentials: credentials({
      db,
      clock,
      root,
      auth,
      limiter,
      send: (path, address, body) => postPhone(path, address, body, true),
      codeFailure,
      codeWent: async () => (await resetWent) ?? "failed",
    }),
    available: rows.available,
    revoke: rows.revoke,
    playerOf: rows.playerOf,
    async settings(id: string, consent: Settings["consent"], country: string | null, date?: Date): Promise<Settings> {
      const { refused, ...summary } = await rows.settings(id);
      // Their codes go to their email then, so Settings speaks of that one.
      if (emailOnly && summary.email) summary.ending = "";
      const state = summary.teen ? await this.parents().stateOf(id) : "none";
      return {
        ...summary,
        consent,
        country,
        parent: state === "none" && refused ? "no" : state,
        date: date ?? new Date(clock.epochMs() + DELETION_WAIT_DAYS * 86400000),
        deleting: !!date,
      };
    },
    sessions: rows.sessions,
    saveLanguage: rows.saveLanguage,
    agreeToTerms: rows.agreeToTerms,
    learnerOf: rows.learnerOf,
    saveName: (userId: string, typed: string, handle: string) => rows.saveName(userId, typed, handle, root.looker),
    savePlace: (id: string, country: string, region: string | null) => rows.savePlace(id, country, region, secret),
    async session(headers: Headers) {
      if (!secret) return null;
      const info = await sessionInfo(auth(), headers);
      if (!info) return null;
      return { identity: await rows.identity(info.sessionId, info.userId), setCookies: info.setCookies ?? [] };
    },
    inviteWorks: (invite: string) => inviteOpen(db, invite),
    joinWithInvite: (userId: string, invite: string) => joinWithInvite(db, userId, invite),
    /** Lets someone in who still waits when Ruken opens to all, so that they aren't shut out if it is invite only again. */
    comeIn: (userId: string) => db.$transaction(tx => stopWaiting(tx, userId)),
    /** They joined with a phone number, which gets no codes now, and have no email here yet. */
    needsEmail: async (number: string) => {
      if (!emailOnly || isEmail(number)) return false;
      const user = await accountBy(db, number);
      return !!user && !signsInWith(user).email;
    },
    /** Signed in, but waiting to be let in, which is only while Ruken is invite only. */
    waits: async (number: string) => root.inviteOnly && (await isWaiting(db, number)),
    async beginSignUp(input: {
      country: string;
      region: string | null;
      phone: string;
      email?: string;
      birthDate: BirthDate;
      password: string;
      browser: string;
      address: string;
    }) {
      const country = countryOf(input.country);
      if (!country) return "closed";
      if (!root.adultsOnly && regionSetsAge(country) && !country.subdivisions?.some(r => r.code === input.region))
        return "no-region";
      const age = ageCheck(input.birthDate, clock, root.adultsOnly ? ADULT_AGE : minAgeIn(input.country, input.region));
      if (age.kind === "invalid" || age.kind === "too-young") return age.kind;
      const number = nameOf(input);
      if (!number || (!isEmail(number) && (emailOnly || (!production && !isMadeUpNumber(number))))) return "bad-phone";
      if (!input.browser || input.password.length < 8 || input.password.length > 128) return "invalid";
      if (isEasyPassword(input.password)) return "easy";
      // New addresses are free to make and numbers are not, so one place gets fewer goes at them in a day.
      if (isEmail(number) && !(await limiter.hit(`api:signup-email:${placeOf(input.address)}`, EMAIL_SIGN_UPS)).allowed)
        return "too-many";
      const context = await auth().$context;
      const passwordHash = await context.password.hash(input.password);
      await keepPending(pending, { number, browser: input.browser, passwordHash, adultOn: new Date(age.adultOn) });
      const response = await postPhone("send-otp", input.address, { phoneNumber: number });
      if (!response.ok) return response.status === 429 ? "too-many" : "not-sent";
      return (await rows.isTaken(number, bannedPhoneKey(lasting))) ? "taken" : "sent";
    },
    checkSignUp,
    async finishSignUp(number: string, browser: string, code: string, address: string, invite = "") {
      const result = await checkSignUp(number, browser, code, address, "", invite);
      return typeof result === "string" ? null : result.cookies;
    },
    async forgot(phoneNumber: string, address: string) {
      const answer = await postPhone("request-password-reset", address, { phoneNumber });
      if (answer.status === 429) return "many";
      return answer.ok ? "sent" : "failed";
    },
    async signIn(phoneNumber: string, password: string, address: string, otp?: string) {
      if (otp !== undefined) {
        if (isEasyPassword(password)) return "easy";
        const reset = await postPhone("reset-password", address, { phoneNumber, otp, newPassword: password });
        if (!reset.ok) return codeFailure(reset);
        await rows.clearPasswordAttempts(hashNumber(phoneNumber, secret), address);
      }
      const answer = await postPhone("signin", address, { phoneNumber, password });
      if (answer.ok) return answer.headers.getSetCookie();
      if (await isSignInPausedFor({ db, clock, secret }, phoneNumber)) return "locked";
      if (answer.status === 429) return "many";
      return answer.status === 401 ? "wrongpw" : "failed";
    },
    async waitlist(country: string, phone: string, address: string, email?: string) {
      if (!secret) return 503;
      const entry = COUNTRIES.find(c => c.code === country && !c.open);
      const typed = email ? typedEmail(email, production) : null;
      if (
        !entry ||
        (emailOnly && !email) ||
        (email
          ? !typed
          : !/^\+[1-9]\d{7,14}$/.test(phone) ||
            (production && !phone.startsWith(entry.dialing)) ||
            (!production && !isMadeUpNumber(phone)))
      )
        return 400;
      if (
        !(await limiter.hit(`api:waitlist:${hashNumber(placeOf(address), secret)}`, { max: 10, windowMs: 3600000 }))
          .allowed
      )
        return 429;
      await rows.waitlist(country, typed ?? phone);
      return 200;
    },
    parents: (teenPersonal = false) =>
      createParentAsks({
        db,
        clock,
        emailOnly,
        texting: () => ({ secret, texter: root.texter, mailer: root.mailer, production, language: root.language }),
        teenPersonal: () => teenPersonal,
        limits: () => readParentAskLimits(root.parentAsks.limits, console.warn),
      }),
    /** Null for someone who began too many today: each one costs us money. */
    async startAgeCheck(userId: string, returnUrl: string) {
      const begun = `api:age-check:${userId}`,
        daily = { max: 5, windowMs: 86_400_000 };
      // One that couldn't begin costs nothing and isn't counted for the day. The tries are, so that many at once don't all get by.
      if ((await limiter.count(begun, daily)) >= daily.max) return null;
      if (!(await limiter.hit(`api:age-check-try:${userId}`, { max: 10, windowMs: 600_000 })).allowed)
        throw new Error("Too many age checks at once");
      const session = await verifier.startSession({ userId, returnUrl });
      await limiter.hit(begun, daily);
      await rows.recordAttempt(userId, production ? "didit" : "fake", session.sessionId);
      return session;
    },
    async webhook(request: Request) {
      const result = await verifier.parseWebhook(request);
      return result.ok ? rows.complete(result) : "heard" in result && !!result.heard;
    },
    fakeResult: (result: Parameters<typeof rows.complete>[0], userId: string) =>
      !production && rows.complete(result, userId),
    async requestDeletion(userId: string, keepSessionId: string | null) {
      const user = await rows.credentials(userId),
        asked = await requestDeletion(deps, userId, keepSessionId);
      if (user && asked !== "staff") for (const to of namesOf(signsInWith(user))) tell(to, "deleting", user.language);
      return asked;
    },
    restoreOnSignIn: (userId: string) => restoreOnSignIn(db, clock, userId),
    purge(money: LeaverMoney, closeCreator: NonNullable<PurgeDeps["closeCreator"]>) {
      if (!secret) throw new Error("Authentication unavailable");
      return purgeDueAccounts({ ...deps, secret, files: root.files, money, closeCreator });
    },
    startSignIn: (input: Parameters<typeof computers.startSignIn>[1]) => computers.startSignIn(deps, input),
    lookAtSignIn: (code: string, address: string) => computers.lookAtSignIn(deps, code, address),
    answerSignIn: (input: Parameters<typeof computers.answerSignIn>[1]) => computers.answerSignIn(deps, input),
    finishSignIn: (input: Parameters<typeof computers.finishSignIn>[1]) => computers.finishSignIn(deps, input),
    /** Null for someone too young too. Their key is kept, and works again once they can open their account. */
    async readKey(header: string | null) {
      const caller = await computers.readKey(deps, header);
      return caller && root.adultsOnly && !(await isKnownAdult(db, clock, caller.userId)) ? null : caller;
    },
    ageBandOf: async (id: string) => ageBand((await birthdayOf(db, id))?.adultOn ?? null, clock),
    whoIs: rows.whoIs,
    /** The day an account locked for age opens by itself. Null when the age isn't known. */
    opensOn: async (id: string) => (await birthdayOf(db, id))?.adultOn ?? null,
    /** A copy of what someone gave and made here, for them alone. */
    details: (id: string) => detailsOf(db, id),
    uploadAllowed: async (id: string) =>
      (await limiter.hit(`api:v1-upload:${id}`, { max: 30, windowMs: 3600000 })).allowed,
    allowed: async (id: string) => (await limiter.hit(`api:v1:${id}`, { max: 120, windowMs: 60000 })).allowed,
    computersOf: (id: string) => computers.computersOf(deps, id),
    renameComputer: (userId: string, id: string, name: string) => computers.renameComputer(deps, userId, id, name),
    removeComputer: (userId: string, id: string) => computers.removeComputer(deps, userId, id),
    makeHelperKey: (input: Parameters<typeof computers.makeHelperKey>[1]) => computers.makeHelperKey(deps, input),
    helperKeysOf: (userId: string, makerId: string) => helperKeysOf(db, clock, userId, makerId),
    removeHelperKey: (userId: string, id: string) => removeHelperKey(db, userId, id),
  };
}
