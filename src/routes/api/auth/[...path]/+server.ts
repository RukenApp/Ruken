import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, forwardToAuth, PUBLIC_AUTH_PATHS } from "../../../../features/accounts/accounts.ts";

export const GET: RequestHandler = async ({ request, url, locals, getClientAddress }) => {
  if (!PUBLIC_AUTH_PATHS.includes(url.pathname.slice("/api/auth".length))) return new Response(null, { status: 404 });
  if (!locals.root.auth.secret) return new Response(null, { status: 503 });
  // Better-auth still recognizes the one session used to undo deletion. Do not expose its user.
  if (url.pathname === "/api/auth/get-session" && !locals.viewer)
    return Response.json(null, { headers: { "cache-control": "no-store" } });
  return forwardToAuth(accountsOf(locals.root).auth().handler, request, getClientAddress());
};
export const POST = GET;
