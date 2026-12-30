import type { RequestHandler } from "./$types";
import { makerRequest } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, (games, game) => games.saveLook(game, request, locals.root.files));
});
