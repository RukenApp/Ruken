import type { RequestHandler } from "./$types";
import { empty, fieldsOf, noStore } from "../../../../../features/actions/actions.ts";
import { lockReportedPost } from "../../../../../features/childsafety/childsafety.ts";
import { deletePost, gate, SAYS_MOST, sendClip } from "../../../../../features/creators/creators.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!gate(locals.root, "/api/creators/posts/[post=id]")) return empty(404);
  if (!locals.viewer) return empty(401);
  const body = await fieldsOf(request);
  if (body instanceof Response) return body;
  if (
    Object.keys(body).some(key => key !== "says" && key !== "send") ||
    (body.send !== undefined && body.send !== true)
  )
    return empty(400);
  if (body.says !== null && typeof body.says !== "string") return empty(400);
  const says = body.says?.trim() || null;
  if (says && ([...says].length > SAYS_MOST || says.includes("\0"))) return empty(400);
  const result = await sendClip(locals.root, locals.viewer, params.post, { says, send: body.send === true });
  if (typeof result !== "string") return Response.json(result, { status: 409, headers: noStore });
  return empty(result === "missing" ? 404 : result === "changed" ? 409 : 204);
};

/**
 * A creator can delete their clip even with uploads shut. An open child report makes
 * `lockReportedPost` keep it for the Owner and record the creator's request to delete it.
 */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const { root, viewer } = locals;
  const removed = viewer && (await deletePost(root, viewer.userId, params.post, lockReportedPost));
  return new Response(null, { status: removed ? 204 : 404, headers: { "cache-control": "private, no-store" } });
};
