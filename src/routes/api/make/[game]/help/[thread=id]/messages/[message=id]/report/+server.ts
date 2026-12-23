import type { RequestHandler } from "./$types";
import { empty, makerHelp, noStore } from "../../../../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../../../../features/games/games.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.game)) return empty(404);
  return makerHelp(locals.viewer.userId, params.game, params.thread, request, params.message);
};
