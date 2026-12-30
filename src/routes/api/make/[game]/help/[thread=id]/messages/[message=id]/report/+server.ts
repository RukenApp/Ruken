import type { RequestHandler } from "./$types";
import { empty, makerHelp } from "../../../../../../../../../features/gethelp/gethelp.ts";
import { slugProblem } from "../../../../../../../../../features/games/games.ts";
import { signedInPrivately } from "../../../../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedInPrivately(async ({ request, params }, viewer) => {
  if (slugProblem(params.game)) return empty(404);
  return makerHelp(viewer.userId, params.game, params.thread, request, params.message);
});
