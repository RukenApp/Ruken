import type { RequestHandler } from "./$types";
import { empty, noStore } from "../../../../../features/actions/actions.ts";
import { unlinkChannel } from "../../../../../features/creators/creators.ts";

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return empty(locals.viewer && await unlinkChannel(locals.viewer.userId, params.place) ? 204 : 404);
};
