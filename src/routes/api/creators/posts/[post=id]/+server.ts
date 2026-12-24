import type { RequestHandler } from "./$types";
import { empty, fieldsOf, noStore } from "../../../../../features/actions/actions.ts";
import { deletePost, gate, notBuilt, SAYS_MOST, sendClip } from "../../../../../features/creators/creators.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts/[post=id]")) return empty(404);
  if (!locals.viewer) return empty(401);
  const body = await fieldsOf(request);
  if (body instanceof Response) return body;
  if (Object.keys(body).some(key => key !== "says" && key !== "send") || body.send !== undefined && body.send !== true) return empty(400);
  if (body.says !== null && typeof body.says !== "string") return empty(400);
  const says = body.says?.trim() || null;
  if (says && ([...says].length > SAYS_MOST || says.includes("\0"))) return empty(400);
  const result = await sendClip(locals.root, locals.viewer, params.post, { says, send: body.send === true });
  if (typeof result !== "string") return Response.json(result, { status: 409, headers: noStore });
  return empty(result === "missing" ? 404 : result === "changed" ? 409 : 204);
};

/**
 * Deletes a clip of one's own, whatever its gate says, so nobody's clip is ever kept from them. Whoever has no such clip gets the `404` of an address
 * that isn't there. `notBuilt` stands where unit A7 hands over the lock of `childsafety`: only an open report of harm to a child asks for one,
 * and nobody can report a post before that. If it were asked sooner, nothing is deleted.
 */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const { root, viewer } = locals;
  return empty(viewer && await deletePost(root, viewer.userId, params.post, notBuilt) ? 204 : 404);
};
