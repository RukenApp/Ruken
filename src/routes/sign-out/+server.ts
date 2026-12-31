import { captureException } from "@sentry/sveltekit";
import { redirect, type RequestHandler } from "@sveltejs/kit";
import { accountsOf, cookiePolicy, copyAuthCookies, forwardToAuth } from "../../features/accounts/accounts.ts";
import { fromHere } from "../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHere(async ({ request, locals, cookies, url, getClientAddress }) => {
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  const signOut = new Request(new URL("/api/auth/sign-out", url), { method: "POST", headers, body: "{}" });
  const result = await forwardToAuth(accountsOf(locals.root).auth().handler, signOut, getClientAddress()).catch(
    (cause: unknown) => {
      captureException(cause);
      return new Response(null, { status: 503 });
    },
  );
  if (result.status >= 500) {
    // The database doesn't answer. They still leave this device, which is what the press is for: nobody else has its cookie.
    const { sessionCookieName } = cookiePolicy(locals.root.auth.baseURL);
    cookies.delete(sessionCookieName, { path: "/", secure: url.protocol === "https:" });
  } else if (!result.ok) return result;
  else copyAuthCookies(cookies, result.headers.getSetCookie());
  redirect(303, "/feed");
});
