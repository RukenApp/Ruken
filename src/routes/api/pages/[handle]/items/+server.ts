import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { itemLimit, MAX_ITEM_OFFSET, personItems } from "../../../../../features/profiles/profiles.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const GET: RequestHandler = async ({ locals, params, url, request, getClientAddress }) => {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) return empty(403);
  if (!validHandle(params.handle)) return empty(404);
  const tab = url.searchParams.get("tab");
  if (tab !== "reposts" && tab !== "reviews") return empty(400);
  const raw = url.searchParams.get("offset") ?? "0";
  if (!/^(?:0|[1-9]\d{0,3})$/.test(raw) || Number(raw) > MAX_ITEM_OFFSET) return empty(400);
  const limit = await itemLimit(locals.viewer, getClientAddress, locals.root.auth.secret);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) },
    });
  const list = await personItems(params.handle, locals.viewer, tab, Number(raw));
  return list ? Response.json(list, { headers: noStore }) : empty(404);
};
