import type { RequestHandler } from "./$types";
import { empty, noStore } from "../../../../../features/actions/actions.ts";
import { deletePost, notBuilt } from "../../../../../features/creators/creators.ts";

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
