import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { text } from "../../../../../features/games/games.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";
import type { RequestHandler } from "./$types";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ locals, request, params }, viewer) => {
  const { userId } = viewer;
  return makerRequest(params.game, locals, async () =>
    gameFilesOf(locals.root).branchesOf(userId, text((await bodyOf(request)).repo)),
  );
});
