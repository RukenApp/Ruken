import type { RequestHandler } from "./$types";
import { seenIn, sendGame } from "../../../send-game.server.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerRequest(params.game, locals, async (games, game) => {
    // In a studio others change it too, so the page says which version it showed.
    const said = game.hand ? await bodyOf(request) : ((await request.json().catch(() => null)) ?? {}),
      seen = game.hand && !game.hand.edits ? seenIn(said.seen) : undefined;
    return sendGame(locals.root, games, game, seen, { mine: said.mine });
  });
});
