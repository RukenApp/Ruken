import type { RequestHandler } from "./$types";
import { sendGame } from "../../../send-game.server.ts";
import { makerRequest } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401 });
  return makerRequest(params.game, locals, (games, game) => sendGame(locals.root, games, game));
};
