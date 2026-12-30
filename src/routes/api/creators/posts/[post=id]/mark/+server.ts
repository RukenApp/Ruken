import { fieldsOf } from "../../../../../../features/actions/actions.ts";
import { gate, markPost, seenPosts, markLimit } from "../../../../../../features/creators/creators.ts";
import { apartOf } from "../../../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: noStore });

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts/[post=id]/mark")) return empty(404);
  const { viewer } = locals;
  if (!viewer) return empty(401);
  const body = await fieldsOf(request);
  if (body instanceof Response) return empty(body.status);
  const { kind, on } = body;
  if (
    Object.keys(body).length !== 2 ||
    (kind !== "save" && kind !== "like" && kind !== "repost") ||
    typeof on !== "boolean"
  )
    return empty(400);
  const { userId, ageBand } = viewer;
  const limit = await markLimit(userId);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
  const seen = (await seenPosts(locals.root, { userId, ageBand, apart: await apartOf(userId) }, [params.post])).get(
    params.post,
  );
  const saved = seen && (await markPost(userId, seen, kind, on));
  return saved ? Response.json(saved, { headers: noStore }) : empty(404);
};
