import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../features/games/games.ts";
import { empty, actionRepository, command, readSwitch, wishlist } from "../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, params }, viewer) => {
  if (slugProblem(params.slug)) return empty(404);
  return command(request, readSwitch, (id, on) => wishlist(actionRepository(), viewer, id, params.slug, on));
});
