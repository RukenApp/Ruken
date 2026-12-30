import type { RequestHandler } from "./$types";
import { empty, makerHelp, noStore } from "../../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { lookSoon } from "../../../../../../../features/looks/looks.ts";
import { match } from "../../../../../../../params/id.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.game) || !match(params.thread)) return empty(404);
  const { userId } = locals.viewer,
    response = await makerHelp(userId, params.game, params.thread, request, undefined, locals.root.looker);
  if (response.ok) lookSoon(locals.root, userId);
  return response;
};
