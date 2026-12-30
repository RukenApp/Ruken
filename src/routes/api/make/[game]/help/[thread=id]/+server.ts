import type { RequestHandler } from "./$types";
import { empty, makerHelp } from "../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../features/games/games.ts";
import { match } from "../../../../../../params/id.ts";
import { notFromElsewherePrivately } from "../../../../../../lib/server/from-here.ts";

export const GET: RequestHandler = notFromElsewherePrivately(async ({ locals, params }) => {
  if (!locals.viewer) return empty(401);
  if (slugProblem(params.game) || !match(params.thread)) return empty(404);
  return makerHelp(locals.viewer.userId, params.game, params.thread);
});
