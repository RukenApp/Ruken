import type { RequestHandler } from "./$types";
import { empty, makerHelp, noStore } from "../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../features/games/games.ts";
import { match } from "../../../../../../params/id.ts";

export const GET: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.has("origin") && request.headers.get("origin") !== url.origin)
    return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.game) || !match(params.thread)) return empty(404);
  return makerHelp(locals.viewer.userId, params.game, params.thread);
};
