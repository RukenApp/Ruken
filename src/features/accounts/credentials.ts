import { createHmac, timingSafeEqual } from "node:crypto";
import type { Clock } from "../../lib/clock.ts";
import { isOff } from "../../lib/hidden.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { bannedPhoneKey } from "../../lib/server/keys.ts";
import { placeOf, type RateLimiter } from "../../lib/server/rate-limit.ts";
import { CLIENT_IP_HEADER, type Auth } from "./auth.ts";
import type { CodeWent } from "./changed-hands.ts";
import { useResetCode } from "./codes.ts";
import { codesPausedFor, countWrongCode, hitPasswordChangeLimit } from "./auth-limits-plugin.ts";
import { clearSignInFailures, recordWrongPassword, reserveSignInAttempt } from "./sign-in-guards.ts";
import { repository, type AccountDatabase } from "./repository.ts";
import { type Viewer } from "./ports.ts";
import { isEasyPassword } from "./easy-password.ts";
import { countryOf, textsReach } from "./countries.ts";
import { hashNumber, typedNumber, isMadeUpNumber } from "./phone.ts";
import { isEmail, namesOf, signsInWith, typedEmail, type SignsInWith } from "./email.ts";
import { said, sendNotice } from "./notices.ts";
import { messagesIn } from "./text-words.ts";

/** What a proof is good for, and nothing else: a new phone or email, a new password, how you're paid, or the bank from one form. */
type Purpose = "phone" | "reset" | "pay" | "bank";
const TEN_MINUTES = 600_000;
/** The provider's own bank form is open for half an hour, and it may ask for an ID too. */
const BANK_FORM = 3_600_000;

type Who = Pick<Viewer, "userId" | "sessionId">;
type Answer = { outcome: string } | { outcome: string; proof: string } | { outcome: string; end: string };

interface Dependencies {
  db: AccountDatabase;
  clock: Clock;
  root: AppRoot;
  auth: () => Auth;
  limiter: RateLimiter;
  send: (path: "request-password-reset", address: string, body: object) => Promise<Response>;
  codeFailure: (response: Response) => Promise<string>;
  /** Which way the last code went, once it has gone. */
  codeWent: () => Promise<CodeWent>;
}

export function credentials({ db, clock, root, auth, limiter, send, codeFailure, codeWent }: Dependencies) {
  const { secret, production, baseURL, lasting = secret } = root.auth;
  const rows = repository(db, clock);
  const guards = { db, clock, secret };
  const limits = { limiter, secret };
  /** Tells every number and address given, so somebody who has one of them can't hide the change from the other. */
  function notice(
    { names, language }: { names: SignsInWith; language: string | null },
    what: "phoneChanged" | "emailChanged" | "passwordChanged",
  ) {
    for (const to of namesOf(names))
      root.runInBackground(async () => {
        try {
          const w = await messagesIn(language, root.language);
          // Someone who lost the account to another person can't ask from inside it, so they write from the contact page.
          const help = what === "passwordChanged" ? baseURL : baseURL + "/contact";
          await sendNotice(root, to, said(w[what], help, w.locale));
        } catch {
          console.warn("Account change notice failed");
        }
      });
  }

  async function consume(number: string, code: string, reset: boolean) {
    if (!/^\d{6}$/.test(code)) return "wrong";
    if (await codesPausedFor(limits, number)) return "many";
    let reason: string;
    if (reset) reason = await useResetCode(auth(), number, code);
    else {
      const body = { phoneNumber: number, code };
      const response = await auth().api.consumePhoneNumberOTP({ body, asResponse: true });
      reason = response.ok ? "ok" : await codeFailure(response);
    }
    if (reason === "ok" && !isEmail(number)) root.runInBackground(() => root.texter.codeUsed(number));
    if (reason === "wrong" || reason === "many") await countWrongCode(limits, number);
    return reason;
  }

  /** What someone signs in with, their password, and the proofs made with them. Null for an account that has neither or no password, and `gone` for one that is leaving. */
  async function proofsOf({ userId, sessionId }: Who) {
    const user = await rows.credentials(userId);
    if (!user) return "gone" as const;
    const names = signsInWith(user),
      [number] = namesOf(names);
    const hash = user.accounts[0]?.password;
    if (!secret || !number || !hash) return null;

    // A step can only continue in this session, with the same phone, email and password, until the proof runs out.
    const sign = (purpose: Purpose, until: string) =>
      createHmac("sha256", secret)
        .update(JSON.stringify([purpose, until, userId, sessionId, names.phoneNumber, names.email, hash]))
        .digest("hex");
    return {
      /** Where their codes go and what their tries count against: the phone, or the email of someone who has none. */
      number,
      names,
      hash,
      language: user.language,
      grant(purpose: Purpose, forMs = TEN_MINUTES) {
        const until = String(clock.epochMs() + forMs);
        return { outcome: "ok", proof: until + "." + sign(purpose, until) };
      },
      proved(purpose: Purpose, proof: string) {
        const [until, signature] = proof.split(".");
        return (
          !!until &&
          Number(until) > clock.epochMs() &&
          !!signature &&
          /^[a-f0-9]{64}$/.test(signature) &&
          timingSafeEqual(Buffer.from(signature), Buffer.from(sign(purpose, until)))
        );
      },
    };
  }

  /** Checks a password, with every limit a sign-in has. Null when it is right. */
  async function wrongPassword({ number, hash }: { number: string; hash: string }, password: string, address: string) {
    if (!password || password.length > 128) return "wrongpw";
    if (!(await hitPasswordChangeLimit(limits, number, address))) return "many";
    if (!(await reserveSignInAttempt(guards, number)).allowed) return "locked";
    if (!(await (await auth().$context).password.verify({ hash, password }))) {
      await recordWrongPassword(guards, number);
      return "wrongpw";
    }
    await clearSignInFailures(guards, number);
    return null;
  }

  async function textCode(number: string, address: string) {
    const response = await send("request-password-reset", address, { phoneNumber: number });
    return { outcome: response.ok ? "sent" : response.status === 429 ? "many" : "failed" };
  }

  /**
   * "Is it you?", before anything about how someone is paid is changed. It is not a step of the function below, because the
   * settings address runs whatever step it is sent, and nobody can be paid in production yet.
   */
  const pay = {
    /** A code answers which way it went: `sent` to the phone with this `end`, `emailed`, or `unsent` when it waits for help. Forgot-password says none of it, to anyone. */
    async sure(
      who: Who,
      address: string,
      said: { password: string } | { text: true } | { code: string },
    ): Promise<Answer> {
      const proofs = await proofsOf(who);
      if (!proofs || proofs === "gone") return { outcome: proofs ?? "failed" };
      if ("text" in said) {
        const asked = await textCode(proofs.number, address);
        if (asked.outcome !== "sent") return asked;
        const went = await codeWent();
        return went === "text" && !isEmail(proofs.number)
          ? { outcome: "sent", end: proofs.number.slice(-4) }
          : { outcome: went === "email" ? "emailed" : went === "help" ? "unsent" : "failed" };
      }
      const wrong =
        "code" in said
          ? await consume(proofs.number, said.code, true)
          : await wrongPassword(proofs, said.password, address);
      return wrong && wrong !== "ok" ? { outcome: wrong } : proofs.grant("pay");
    },
    /** Whether a proof still stands. `expired` is one to ask for again, and `gone` an account that has started to leave. */
    async checkProof(who: Who, purpose: "pay" | "bank", proof: string): Promise<"ok" | "expired" | "gone"> {
      const proofs = await proofsOf(who);
      return proofs === "gone" ? proofs : proofs?.proved(purpose, proof) ? "ok" : "expired";
    },
    /** The proof that saves the bank from a form this one opens, because the form can take longer than ten minutes. It does nothing else. */
    async forBank(who: Who, proof: string) {
      const proofs = await proofsOf(who);
      return proofs && proofs !== "gone" && proofs.proved("pay", proof) ? proofs.grant("bank", BANK_FORM).proof : null;
    },
  };

  /** The new number or address somebody typed in Settings, or what is wrong with it. */
  function nameIn(field: (key: string) => string) {
    if (field("email")) return typedEmail(field("email"), production) ?? "shortph";
    const country = countryOf(field("country"));
    if (isOff(root, "phone") || !country || !textsReach(country)) return "shutph";
    const next = typedNumber(field("country"), field("phone"));
    return next && (production || isMadeUpNumber(next)) ? next : "shortph";
  }

  /** Sends a code to a new number or address, or with that code makes it theirs. */
  async function changeName(
    viewer: Viewer,
    proofs: Exclude<Awaited<ReturnType<typeof proofsOf>>, "gone" | null | undefined>,
    address: string,
    step: "phone" | "confirm",
    field: (key: string) => string,
  ): Promise<Answer> {
    const next = nameIn(field);
    if (next === "shutph" || next === "shortph") return { outcome: next };
    if (step === "phone") {
      // Keep signed-in changes separate from the sign-up address budget. The plugin still
      // applies the same per-number and per-address/number limits to both paths. Counted before we say
      // whether it is taken, and by the account too, so nobody can check a list of them.
      for (const from of [placeOf(address), viewer.userId])
        if (!(await limiter.hit("api:change-phone:" + from, { max: 5, windowMs: 3600000 })).allowed)
          return { outcome: "many" };
      if (await rows.isTaken(next, bannedPhoneKey(lasting))) return { outcome: "usedph" };
      const response = await auth().api.sendPhoneNumberOTP({
        body: { phoneNumber: next },
        headers: { [CLIENT_IP_HEADER]: address },
        asResponse: true,
      });
      return { outcome: response.ok ? "sent" : response.status === 429 ? "many" : "failed" };
    }
    const outcome = await consume(next, field("code"), false);
    if (outcome !== "ok") return { outcome };
    if (
      (await rows.isTaken(next, bannedPhoneKey(lasting))) ||
      !(await rows.replaceName(viewer, proofs.names, proofs.hash, next))
    )
      return { outcome: "usedph" };
    notice(proofs, isEmail(next) ? "emailChanged" : "phoneChanged");
    return { outcome: "saved" };
  }

  async function change(
    viewer: Viewer,
    address: string,
    step: string,
    field: (key: string) => string,
  ): Promise<Answer> {
    const proofs = await proofsOf(viewer);
    if (!proofs || proofs === "gone") return { outcome: "failed" };
    const { number, names, hash, grant } = proofs;
    const proved = (purpose: Purpose) => proofs.proved(purpose, field("proof"));
    if (step === "current" || step === "password") {
      const wrong = await wrongPassword(proofs, field("password"), address);
      if (wrong) return { outcome: wrong };
      if (step === "current") return grant("phone");
    }
    if (step === "phone" || step === "confirm")
      return proved("phone") ? changeName(viewer, proofs, address, step, field) : { outcome: "expired" };
    if (step === "forgot") return textCode(number, address);
    if (step === "check") {
      const outcome = await consume(number, field("code"), true);
      return outcome === "ok" ? grant("reset") : { outcome };
    }
    if (step !== "password" && !(step === "reset" && proved("reset"))) return { outcome: "expired" };
    const next = field("fresh");
    if (next.length < 8 || next.length > 128) return { outcome: "short" };
    if (isEasyPassword(next)) return { outcome: "easy" };
    const password = await (await auth().$context).password.hash(next);
    if (!(await rows.replacePassword(viewer, names, hash, password))) return { outcome: "failed" };
    for (const name of namesOf(names)) {
      await clearSignInFailures(guards, name);
      await rows.clearPasswordAttempts(hashNumber(name, secret), address);
    }
    notice(proofs, "passwordChanged");
    return { outcome: "saved" };
  }
  /**
   * Asked before something a borrowed or forgotten screen must not do: letting a computer in, making a key, deleting the account. It has
   * every limit a sign-in has.
   */
  async function isThem(
    who: Who,
    address: string,
    password: unknown,
  ): Promise<"ok" | "failed" | "wrongpw" | "many" | "locked"> {
    const proofs = await proofsOf(who);
    if (!proofs || proofs === "gone") return "failed";
    return (await wrongPassword(proofs, typeof password === "string" ? password : "", address)) ?? "ok";
  }
  return Object.assign(change, { pay, isThem });
}
