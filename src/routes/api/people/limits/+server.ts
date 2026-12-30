import type { RequestHandler } from "./$types";
import { limitsOf, listLimit } from "../../../../features/people/people.ts";

const noStore = { "cache-control": "private, no-store" };

export const GET: RequestHandler = async ({ request, url, locals }) => {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  const limit = await listLimit(viewer.userId);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) },
    });
  const kind = url.searchParams.get("kind");
  if (kind !== "block" && kind !== "mute" && kind !== "restrict")
    return new Response(null, { status: 400, headers: noStore });
  const page = await limitsOf(viewer.userId, kind, url.searchParams.get("cursor"));
  return page ? Response.json(page, { headers: noStore }) : new Response(null, { status: 400, headers: noStore });
};
