import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { makerRequest, noStore } from "../../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerRequest(
    params.game,
    locals,
    async (games, game) => (await games.saveLook(game, request, locals.root.files, newGamesOpen)) && { unsent: true },
  );
};
