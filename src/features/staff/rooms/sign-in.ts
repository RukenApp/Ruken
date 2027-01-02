import type { Cookies } from "@sveltejs/kit";
import { STAFF_SESSION_SECONDS } from "../../../lib/account-rules.ts";
import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot as Root } from "../../../lib/server/root.ts";
import { accountsOf, cookiePolicy, facesOf } from "../../accounts/accounts.ts";
import { accessRows } from "../store/access.ts";
import { toBase32 } from "../totp.ts";
import type { Door } from "./sign-in.browser.ts";

export type Staff = NonNullable<Awaited<ReturnType<ReturnType<typeof accessRows>["session"]>>>;
type Member = { userId: string; sessionId: string; name: string; handle: string | null };

const STAFF_COOKIE = "rk_staff";
export const STAFF_SIGN_IN = "/staff/sign-in";
/** On every answer from a staff address. */
export const STAFF_HEADERS = { "cache-control": "private, no-store", "x-robots-tag": "noindex" };

/** Whether a route is one of the staff ones, by its id with any (group) folders left out. */
export function staffRoute(id: string | null): "door" | "api" | "page" | null {
  const address = id?.replace(/\/\([^)]*\)/g, "") ?? "";
  if (address === STAFF_SIGN_IN) return "door";
  if (/^\/api\/staff(?:\/|$)/.test(address)) return "api";
  return /^\/staff(?:\/|$)/.test(address) ? "page" : null;
}

/** The staff session this request carries. Only a request to a staff address keeps it from going idle. */
export async function staffOf(
  viewer: Member | null,
  cookies: Pick<Cookies, "get">,
  use: boolean,
): Promise<Staff | null> {
  const token = viewer && cookies.get(STAFF_COOKIE);
  return token ? accessRows().session(token, viewer, use) : null;
}

export const isStaffAccount = (userId: string) => accessRows().isStaffAccount(userId);

export function keepStaffCookie(cookies: Cookies, url: URL, token: string) {
  cookies.set(STAFF_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "strict",
    secure: cookiePolicy(url.origin).secure,
    maxAge: STAFF_SESSION_SECONDS,
  });
}

export function dropStaffCookie(cookies: Cookies, url: URL) {
  cookies.delete(STAFF_COOKIE, {
    path: "/",
    httpOnly: true,
    sameSite: "strict",
    secure: cookiePolicy(url.origin).secure,
  });
}

/** What a code app scans. It leaves out SHA1, 6 digits and 30 seconds, which are what the format means without them. */
export function codeAppLink(handle: string | null, secret: string) {
  return `otpauth://totp/Ruken%20staff${handle ? ":" + encodeURIComponent(handle) : ""}?secret=${secret}&issuer=Ruken%20staff`;
}

export function staffDoor(root: Root, clock = systemClock) {
  const rows = accessRows(clock);
  return {
    async open(viewer: Member | null): Promise<Door> {
      const standing = viewer && (await rows.standing(viewer.userId, viewer.sessionId));
      if (!viewer || !standing) return { state: "password", name: null };
      const { name, handle, userId } = viewer;
      if (standing.ended) return { state: "out" };
      if (standing.paused) return { state: "paused" };
      if (standing.hasApp) {
        const state = standing.locked ? "locked" : standing.asked ? "lost-sent" : "code";
        const photo = (await facesOf([userId], clock))(userId);
        return { state, name, photo, ask: standing.ask, asked: standing.asked };
      }
      const secret = standing.fresh ? await rows.setUpSecret(userId, viewer.sessionId, root.staff.sealKey) : null;
      if (!secret) return { state: "password", name };
      const key = toBase32(secret);
      return { state: "set-up", name, key, link: codeAppLink(handle, key) };
    },

    /**
     * The members' own sign-in, for staff alone. For any other number a password nobody has is tried in place of the typed
     * one, so what it answers, counts and takes is what a wrong password does, and nobody is signed in.
     */
    async password(typed: {
      viewer: Member | null;
      country: string;
      phone: string;
      email?: string;
      password: string;
      address: string;
      request: Request;
    }) {
      const { viewer, country, phone, email = "", password, address, request } = typed;
      const accounts = accountsOf(root, undefined, clock, request);
      const known = viewer && !phone && !email && (await rows.isStaffAccount(viewer.userId));
      const number = known ? await rows.nameOf(viewer.userId) : accounts.nameOf({ country, phone, email });
      if (!number) return "badphone";
      const fits = password.length > 0 && password.length <= 128;
      const tried = (await rows.hasStaffName(number)) && fits ? password : crypto.randomUUID();
      const answer = await accounts.signIn(number, tried, address);
      if (typeof answer !== "string" || answer === "wrongpw") return answer;
      // The members' lock is an hour on the number and not this door's own, so it reads as too many tries.
      return answer === "many" || answer === "locked" ? "many" : "failed";
    },

    /** The six numbers: the first ones finish set-up, and later ones sign in. */
    setUp: (viewer: Member, code: string) =>
      rows.finishSetUp(viewer.userId, viewer.sessionId, code, root.staff.sealKey),
    code: (viewer: Member, code: string) => rows.signIn(viewer.userId, viewer.sessionId, code, root.staff.sealKey),
    /**
     * Runs one command typed on a computer that carries the person's own key, with six numbers of its own. Its staff session is over when
     * the command is, so the key by itself never opens anything here.
     */
    async once<T>(member: { userId: string; sessionId: string }, code: string, run: (staff: Staff) => Promise<T>) {
      const made = await rows.signIn(member.userId, member.sessionId, code, root.staff.sealKey, "sign_in.terminal");
      if (made.outcome !== "in") return { no: made.outcome } as const;
      try {
        const staff = await rows.session(made.token, member, false);
        return staff ? ({ done: await run(staff) } as const) : ({ no: "refused" } as const);
      } finally {
        // What was decided is kept by now, and nobody holds the token, so a session that won't end here goes idle by itself.
        await rows
          .end(made.token)
          .catch(cause =>
            console.error("staff: a command's session didn't end", cause instanceof Error ? cause.name : ""),
          );
      }
    },
    lostPhone: (userId: string) => rows.askLostPhone(userId),
    signOut: (staff: Staff) => rows.signOut(staff),
    resetOwner: () => rows.resetOwner(),
  };
}
