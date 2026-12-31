import type { RequestHandler } from "./$types";
import { limitsOf, listLimit, restrictsAny } from "../../../../features/people/people.ts";
import { notFromElsewherePrivately, privately } from "../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewherePrivately(async ({ url, locals }) => {
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: privately });
  const limit = await listLimit(viewer.userId);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const kind = url.searchParams.get("kind");
  if (kind !== "block" && kind !== "mute" && kind !== "restrict")
    return new Response(null, { status: 400, headers: privately });
  const page = await limitsOf(viewer.userId, kind, url.searchParams.get("cursor"));
  return page
    ? Response.json({ ...page, restricts: await restrictsAny(viewer.userId) }, { headers: privately })
    : new Response(null, { status: 400, headers: privately });
});
