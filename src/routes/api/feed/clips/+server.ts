import { fieldsOf } from "../../../../features/actions/actions.ts";
import { clipCountLimit, countClipDays, deeperOpen, readClipCounts } from "../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

/** What a feed says of the clips it showed. Nothing about who is kept, here or in the count. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, getClientAddress }) => {
  if (!deeperOpen(locals.root)) return emptyPrivately(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return emptyPrivately(body.status);
  const seen = readClipCounts(body);
  if (!seen) return emptyPrivately(400);
  const { viewer } = locals;
  if (viewer?.isStaff) return emptyPrivately(204);
  const limit = await clipCountLimit(viewer?.userId, getClientAddress, locals.root.auth.secret);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  await countClipDays(seen, viewer?.userId ?? null);
  return emptyPrivately(204);
});
