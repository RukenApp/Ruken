import { unlinkChannel } from "../../../../../features/creators/creators.ts";
import { match } from "../../../../../params/place.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const DELETE: RequestHandler = fromHerePrivately(async ({ locals, params }) => {
  const gone = locals.viewer && match(params.place) && (await unlinkChannel(locals.viewer.userId, params.place));
  return new Response(null, { status: gone ? 204 : 404, headers: privately });
});
