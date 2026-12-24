import { empty, fieldsOf, noStore } from "../../../../features/actions/actions.ts";
import { countPost, gate, seenPosts } from "../../../../features/creators/creators.ts";
import { apartOf } from "../../../../features/people/people.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/watched")) return empty(404);
  const body = await fieldsOf(request);
  if (body instanceof Response) return body;
  const played = "played" in body, ids = played ? [body.played] : body.posts;
  if (Object.keys(body).length !== 1 || !Array.isArray(ids) || !ids.length || ids.length > 10 ||
    ids.some(id => typeof id !== "string" || !/^[a-z][a-z0-9]{23}$/.test(id))) return empty(400);
  const { viewer } = locals;
  const seen = await seenPosts(locals.root, viewer && { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) }, ids);
  for (const post of seen.values()) await countPost(post, played ? "played" : "watched");
  return empty(204);
};
