import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { itemLimit, followCursor, followsPage } from "../../../../../features/profiles/profiles.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const GET: RequestHandler = async ({ locals, params, url, request, getClientAddress }) => {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) return empty(403);
  if (!validHandle(params.handle)) return empty(404);
  const tab = url.searchParams.get("tab");
  if (tab !== "followers" && tab !== "following") return empty(400);
  const q = url.searchParams.get("q") ?? "";
  if (Array.from(q).length > 40 || q.includes("\0")) return empty(400);
  const raw = url.searchParams.get("cursor");
  const after = raw === null ? null : followCursor(raw);
  if (raw !== null && !after) return empty(400);
  try {
    const limit = await itemLimit(locals.viewer, getClientAddress, locals.root.auth.secret, "follows");
    if (!limit.allowed)
      return new Response(null, {
        status: 429,
        headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) },
      });
    const list = await followsPage(params.handle, locals.viewer, tab, q, after);
    return list ? Response.json(list, { headers: noStore }) : empty(404);
  } catch {
    return empty(500);
  }
};
