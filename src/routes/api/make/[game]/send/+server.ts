import type { RequestHandler } from "./$types";
import { seenIn, sendGame } from "../../../send-game.server.ts";
import { bodyOf, makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals, async (games, game) => {
    // In a studio others change it too, so the page says which version it showed.
    const seen = game.hand && !game.hand.edits ? seenIn((await bodyOf(request)).seen) : undefined;
    return sendGame(locals.root, games, game, seen);
  });
};
