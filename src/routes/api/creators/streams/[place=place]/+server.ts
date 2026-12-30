import { unlinkChannel } from "../../../../../features/creators/creators.ts";
import { match } from "../../../../../params/place.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const gone = locals.viewer && match(params.place) && (await unlinkChannel(locals.viewer.userId, params.place));
  return new Response(null, { status: gone ? 204 : 404, headers: noStore });
};
