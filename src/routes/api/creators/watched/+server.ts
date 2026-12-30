import { fieldsOf } from "../../../../features/actions/actions.ts";
import { countPost, gate, seenPosts, watchLimit } from "../../../../features/creators/creators.ts";
import { apartOf } from "../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, fromHerePrivately, privately } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHerePrivately(async ({ request, locals, getClientAddress }) => {
  if (!gate(locals.root, "/api/creators/watched")) return emptyPrivately(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return emptyPrivately(body.status);
  const played = "played" in body,
    ids = played ? [body.played] : body.posts;
  if (
    Object.keys(body).length !== 1 ||
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 10 ||
    ids.some(id => typeof id !== "string" || !/^[a-z][a-z0-9]{23}$/.test(id))
  )
    return emptyPrivately(400);
  const { viewer } = locals;
  if (viewer?.isStaff) return emptyPrivately(204);
  const limit = await watchLimit(viewer?.userId, getClientAddress, locals.root.auth.secret, ids.length);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const seen = await seenPosts(
    locals.root,
    viewer && { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) },
    ids,
  );
  for (const post of seen.values()) await countPost(post, played ? "played" : "watched");
  return emptyPrivately(204);
});
