import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { makerRequest } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(
    params.game,
    locals,
    async (games, game) => (await games.saveLook(game, request, locals.root.files, newGamesOpen)) && { unsent: true },
  );
});
