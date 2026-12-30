import { fieldsOf } from "../../../../features/actions/actions.ts";
import { clipCountLimit, countClipDays, deeperOpen, readClipCounts } from "../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

/** What a feed says of the clips it showed. Nothing about who is kept, here or in the count. */
export const POST: RequestHandler = async ({ request, url, locals, getClientAddress }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!deeperOpen(locals.root)) return empty(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return empty(body.status);
  const seen = readClipCounts(body);
  if (!seen) return empty(400);
  const { viewer } = locals;
  if (viewer?.isStaff) return empty(204);
  const limit = await clipCountLimit(viewer?.userId, getClientAddress, locals.root.auth.secret);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
  await countClipDays(seen, viewer?.userId ?? null);
  return empty(204);
};
