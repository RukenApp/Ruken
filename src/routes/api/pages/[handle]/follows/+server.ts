import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { itemLimit, followCursor, followsPage } from "../../../../../features/profiles/profiles.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, notFromElsewherePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewherePrivately(async ({ locals, params, url, getClientAddress }) => {
  if (!validHandle(params.handle)) return emptyPrivately(404);
  const tab = url.searchParams.get("tab");
  if (tab !== "followers" && tab !== "following") return emptyPrivately(400);
  const q = url.searchParams.get("q") ?? "";
  if (Array.from(q).length > 40 || q.includes("\0")) return emptyPrivately(400);
  const raw = url.searchParams.get("cursor");
  const after = raw === null ? null : followCursor(raw);
  if (raw !== null && !after) return emptyPrivately(400);
  try {
    const limit = await itemLimit(locals.viewer, getClientAddress, locals.root.auth.secret, "follows");
    if (!limit.allowed)
      return new Response(null, {
        status: 429,
        headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
      });
    const list = await followsPage(params.handle, locals.viewer, tab, q, after);
    return list ? Response.json(list, { headers: privately }) : emptyPrivately(404);
  } catch {
    return emptyPrivately(500);
  }
});
