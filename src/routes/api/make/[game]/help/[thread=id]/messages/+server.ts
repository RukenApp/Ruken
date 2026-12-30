import type { RequestHandler } from "./$types";
import { empty, makerHelp } from "../../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../../features/games/games.ts";
import { lookSoon } from "../../../../../../../features/looks/looks.ts";
import { match } from "../../../../../../../params/id.ts";
import { signedInPrivately } from "../../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, locals, params }, viewer) => {
  if (slugProblem(params.game) || !match(params.thread)) return empty(404);
  const { userId } = viewer,
    response = await makerHelp(userId, params.game, params.thread, request, undefined, locals.root.looker);
  if (response.ok) lookSoon(locals.root, userId);
  return response;
});
