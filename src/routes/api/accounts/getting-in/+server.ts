import type { RequestHandler } from "@sveltejs/kit";
import {
  accountsOf,
  cookiePolicy,
  copyAuthCookies,
  newBrowserValue,
  PENDING_MS,
} from "../../../../features/accounts/accounts.ts";
import { lookSoon } from "../../../../features/looks/looks.ts";
import { switches } from "../../../../features/staff/staff.ts";
import { asked } from "../../../../lib/words/asked.ts";
import { pickSiteWords } from "../../../../lib/words/site/index.ts";
import { fromHere } from "../../../../lib/server/from-here.ts";

const browserKey = "rk_signup_browser";
const reply = (outcome: string, extra = {}) =>
  Response.json({ outcome, ...extra }, { headers: { "cache-control": "no-store" } });

async function saveName(accounts: ReturnType<typeof accountsOf>, userId: string, name: string, handle: string) {
  if (handle.includes("-")) return reply("badaddr");
  const result = await accounts.saveName(userId, name, handle);
  return reply(result.status === "invalid" ? "badaddr" : result.status, { suggestions: result.suggestions });
}

/** An old password can be shorter than what a new one has to be. */
const fitsPassword = (password: string, isNew: boolean) => password.length <= 128 && (!isNew || password.length >= 8);

const SIGN_UP_SAYS = {
  closed: "country-closed",
  "no-region": "noprovince",
  "too-young": "too-young",
  invalid: "nobday",
  easy: "easy",
  "bad-phone": "badphone",
  "too-many": "many",
  "not-sent": "failed",
  sent: "sent",
  taken: "taken",
};

export const POST: RequestHandler = fromHere(async ({ locals, request, cookies, url, getClientAddress }) => {
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return reply("failed");
  const field = (key: string): string => (typeof data[key] === "string" ? data[key] : "");
  const step = field("step");
  const { root } = locals;
  const accounts = accountsOf(root, undefined, undefined, request);
  const country = field("country");
  const region = field("region") || null;
  if (step === "name" || step === "about") {
    const viewer = locals.viewer ?? locals.waiting;
    if (!viewer) return new Response(null, { status: 401 });
    if (step === "name") return saveName(accounts, viewer.userId, field("name"), field("handle"));
    const saved = await accounts.savePlace(viewer.userId, country, region);
    if (saved === "removed") {
      const { secure, sessionCookieName } = cookiePolicy(root.auth.baseURL);
      cookies.delete(sessionCookieName, { path: "/", httpOnly: true, sameSite: "lax", secure });
      return reply("too-young", { removed: true });
    }
    // The name they picked is looked at from here on, once it is clear that the account stays.
    if (saved === "saved") lookSoon(root, viewer.userId);
    return reply(saved, { adult: viewer.ageBand === "adult" });
  }
  const phone = field("phone");
  const email = field("email");
  const password = field("password");
  const code = field("code");
  const invite = field("invite");
  const address = getClientAddress();
  // The code makes the account, so somebody halfway waits too.
  if ((step === "signup" || step === "code") && !(await switches()).sign_ups)
    return reply("joining-closed", { says: pickSiteWords(asked()).closed.signUps });
  if (step === "signup") {
    const browser = newBrowserValue();
    const birthDate = { year: Number(field("year")), month: Number(field("month")), day: Number(field("day")) };
    const result = await accounts.beginSignUp({ country, region, phone, email, birthDate, password, browser, address });
    if (result === "sent")
      cookies.set(browserKey, browser, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: cookiePolicy(url.origin).secure,
        maxAge: PENDING_MS / 1000,
      });
    return reply(SIGN_UP_SAYS[result]);
  }
  const number = accounts.nameOf({ country, phone, email });
  if (!number) return reply("badphone");
  if (step === "forgot") return reply(await accounts.forgot(number, address));
  if ((step === "code" || step === "newpw") && !/^\d{6}$/.test(code)) return reply("wrong");
  if (step === "code") {
    const result = await accounts.checkSignUp(number, cookies.get(browserKey) ?? "", code, address, country, invite);
    if (typeof result === "string") return reply(result);
    copyAuthCookies(cookies, result.cookies);
    cookies.delete(browserKey, { path: "/" });
    return reply("verified", { adult: result.adult, waits: result.waits });
  }
  if (step !== "signin" && step !== "newpw") return reply("failed");
  if (!fitsPassword(password, step === "newpw")) return reply("short");
  const result = await accounts.signIn(number, password, address, step === "newpw" ? code : undefined);
  if (typeof result === "string") return reply(result);
  copyAuthCookies(cookies, result);
  return reply("signed-in", { waits: await accounts.waits(number), addsEmail: await accounts.needsEmail(number) });
});
