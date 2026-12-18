import { redirect, type RequestHandler } from "@sveltejs/kit";
import { accountsOf, copyAuthCookies, forwardToAuth } from "../../features/accounts/accounts.ts";

export const POST: RequestHandler = async ({ request, locals, cookies, url, getClientAddress }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");
  const signOut = new Request(new URL("/api/auth/sign-out", url), { method: "POST", headers, body: "{}" });
  const result = await forwardToAuth(accountsOf(locals.root).auth().handler, signOut, getClientAddress());
  if (!result.ok) return result;
  copyAuthCookies(cookies, result.headers.getSetCookie());
  redirect(303, "/feed");
};
