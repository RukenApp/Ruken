import { gameFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import type { RequestHandler } from "./$types";
import { makerRequest } from "../../../maker.server.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, (_, game) =>
    gameFilesOf(locals.root).uploads(game).part(params.upload, Number(params.piece), request),
  );
});
