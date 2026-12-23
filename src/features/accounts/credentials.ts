import { createHmac, timingSafeEqual } from "node:crypto";
import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { bannedPhoneKey } from "../../lib/server/keys.ts";
import type { RateLimiter } from "../../lib/server/rate-limit.ts";
import { CLIENT_IP_HEADER, type Auth } from "./auth.ts";
import { codesPausedFor, countWrongCode, hitPasswordChangeLimit } from "./auth-limits-plugin.ts";
import { clearSignInFailures, recordWrongPassword, reserveSignInAttempt } from "./sign-in-guards.ts";
import { repository, type AccountDatabase } from "./repository.ts";
import { type Viewer } from "./ports.ts";
import { countryOf } from "./countries.ts";
import { hashNumber, typedNumber, isMadeUpNumber } from "./phone.ts";
import { passwordChangedText } from "./text-words.ts";
import { pickWords } from "../../lib/words/index.ts";

interface Dependencies {
  db: AccountDatabase;
  clock: Clock;
  root: AppRoot;
  auth: () => Auth;
  limiter: RateLimiter;
  send: (path: "request-password-reset", address: string, body: object) => Promise<Response>;
  codeFailure: (response: Response) => Promise<string>;
}

export function credentials({ db, clock, root, auth, limiter, send, codeFailure }: Dependencies) {
  const { secret, production, baseURL } = root.auth;
  const rows = repository(db, clock);
  const guards = { db, clock, secret };
  const limits = { limiter, secret };
  function notice(to: string, body: string) {
    root.runInBackground(async () => {
      try { await root.texter.send({ to, line: "account", body }); }
      catch { console.warn("Account change notice failed"); }
    });
  }

  async function consume(number: string, code: string, reset: boolean) {
    if (!/^\d{6}$/.test(code)) return "wrong";
    if (await codesPausedFor(limits, number)) return "many";
    // Use the phone plugin's reset identifier, with the same three attempts and atomic consumption.
    const phoneNumber = reset ? number + "-request-password-reset" : number;
    const response = await auth().api.consumePhoneNumberOTP({ body: { phoneNumber, code }, asResponse: true });
    if (response.ok) {
      root.runInBackground(() => root.texter.codeUsed(number));
      return "ok";
    }
    const reason = await codeFailure(response);
    if (reason === "wrong" || reason === "many") await countWrongCode(limits, number);
    return reason;
  }

  return async (viewer: Viewer, address: string, step: string, field: (key: string) => string) => {
    const { userId, sessionId } = viewer;
    const user = await rows.credentials(userId);
    const number = user.phoneNumber;
    const hash = user.accounts[0]?.password;
    if (!secret || !number || !hash) return { outcome: "failed" };

    // A step can only continue in this session, with the same phone and password, for ten minutes.
    const sign = (purpose: string, until: string) => createHmac("sha256", secret)
      .update(JSON.stringify([purpose, until, userId, sessionId, number, hash])).digest("hex");
    function grant(purpose: string) {
      const until = String(clock.epochMs() + 600000);
      return { outcome: "ok", proof: until + "." + sign(purpose, until) };
    }
    function proved(purpose: string) {
      const [until, signature] = field("proof").split(".");
      return !!until && Number(until) > clock.epochMs() && !!signature && /^[a-f0-9]{64}$/.test(signature) &&
        timingSafeEqual(Buffer.from(signature), Buffer.from(sign(purpose, until)));
    }
    if (step === "current" || step === "password") {
      const password = field("password");
      if (!password || password.length > 128) return { outcome: "wrongpw" };
      if (!await hitPasswordChangeLimit(limits, number, address)) return { outcome: "many" };
      if (!(await reserveSignInAttempt(guards, number)).allowed) return { outcome: "locked" };
      if (!await (await auth().$context).password.verify({ hash, password })) {
        await recordWrongPassword(guards, number);
        return { outcome: "wrongpw" };
      }
      await clearSignInFailures(guards, number);
      if (step === "current") return grant("phone");
    }
    if (step === "phone" || step === "confirm") {
      if (!proved("phone")) return { outcome: "expired" };
      if (!countryOf(field("country"))) return { outcome: "shutph" };
      const next = typedNumber(field("country"), field("phone"));
      if (!next || (!production && !isMadeUpNumber(next))) return { outcome: "shortph" };
      if (await rows.isTaken(next, bannedPhoneKey(secret))) return { outcome: "usedph" };
      if (step === "phone") {
        // Keep signed-in changes separate from the sign-up address budget. The plugin still
        // applies the same per-number and per-address/number limits to both paths.
        if (!(await limiter.hit("api:change-phone:" + address, { max: 5, windowMs: 3600000 })).allowed)
          return { outcome: "many" };
        const response = await auth().api.sendPhoneNumberOTP({
          body: { phoneNumber: next }, headers: { [CLIENT_IP_HEADER]: address }, asResponse: true,
        });
        return { outcome: response.ok ? "sent" : response.status === 429 ? "many" : "failed" };
      }
      const outcome = await consume(next, field("code"), false);
      if (outcome !== "ok") return { outcome };
      if (!await rows.replacePhone(viewer, number, hash, next)) return { outcome: "usedph" };
      notice(number, pickWords().settings.changedText(baseURL));
      return { outcome: "saved" };
    }
    if (step === "forgot") {
      const response = await send("request-password-reset", address, { phoneNumber: number });
      return { outcome: response.ok ? "sent" : response.status === 429 ? "many" : "failed" };
    }
    if (step === "check") {
      const outcome = await consume(number, field("code"), true);
      return outcome === "ok" ? grant("reset") : { outcome };
    }
    if (step !== "password" && !(step === "reset" && proved("reset"))) return { outcome: "expired" };
    const next = field("fresh");
    if (next.length < 8 || next.length > 128) return { outcome: "short" };
    const password = await (await auth().$context).password.hash(next);
    if (!await rows.replacePassword(viewer, number, hash, password)) return { outcome: "failed" };
    await clearSignInFailures(guards, number);
    await rows.clearPasswordAttempts(hashNumber(number, secret), address);
    notice(number, passwordChangedText(baseURL));
    return { outcome: "saved" };
  };
}
