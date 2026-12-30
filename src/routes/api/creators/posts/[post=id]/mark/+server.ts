import { fieldsOf } from "../../../../../../features/actions/actions.ts";
import { gate, markPost, seenPosts, markLimit } from "../../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";
import { emptyPrivately, fromHerePrivately, privately } from "../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, params }) => {
  if (!gate(locals.root, "/api/creators/posts/[post=id]/mark")) return emptyPrivately(404);
  const { viewer } = locals;
  if (!viewer) return emptyPrivately(401);
  const body = await fieldsOf(request);
  if (body instanceof Response) return emptyPrivately(body.status);
  const { kind, on } = body;
  if (
    Object.keys(body).length !== 2 ||
    (kind !== "save" && kind !== "like" && kind !== "repost") ||
    typeof on !== "boolean"
  )
    return emptyPrivately(400);
  const { userId, ageBand } = viewer;
  const limit = await markLimit(userId);
  if (!limit.allowed)
    return new Response(null, {
      status: 429,
      headers: { ...privately, "retry-after": String(limit.retryAfterSeconds) },
    });
  const seen = (await seenPosts(locals.root, { userId, ageBand, apart: await apartOf(userId) }, [params.post])).get(
    params.post,
  );
  const saved = seen && (await markPost(userId, seen, kind, on));
  return saved ? Response.json(saved, { headers: privately }) : emptyPrivately(404);
});
