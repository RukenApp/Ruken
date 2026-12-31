import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { itemLimit, MAX_ITEM_OFFSET, personItems } from "../../../../../features/profiles/profiles.ts";
import { isOff } from "../../../../../lib/hidden.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, notFromElsewherePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewherePrivately(async ({ locals, params, url, getClientAddress }) => {
  if (!validHandle(params.handle)) return emptyPrivately(404);
  const tab = url.searchParams.get("tab");
  if (tab !== "reposts" && tab !== "reviews") return emptyPrivately(400);
  if (isOff(locals.root, tab)) return emptyPrivately(404);
  const raw = url.searchParams.get("offset") ?? "0";
  if (!/^(?:0|[1-9]\d{0,3})$/.test(raw) || Number(raw) > MAX_ITEM_OFFSET) return emptyPrivately(400);
  const limit = await itemLimit(locals.viewer, getClientAddress, locals.root.auth.secret);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const list = await personItems(params.handle, locals.viewer, tab, Number(raw));
  return list ? Response.json(list, { headers: privately }) : emptyPrivately(404);
});
