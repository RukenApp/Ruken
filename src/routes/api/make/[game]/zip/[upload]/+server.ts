import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { editionsOf } from "../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { makerChange, makerRequest, noStore } from "../../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    // The files of a version players pick wait for nobody until its maker sends it.
    const version = url.searchParams.get("version");
    if (version)
      return gameFilesOf(locals.root).land(game, params.upload, newGamesOpen, (await editionsOf(game).get(version)).id);
    // New files for a game that waits go to a person as they are.
    if (game.pendingSince) await newGamesOpen();
    return gameFilesOf(locals.root).land(game, params.upload, newGamesOpen);
  });
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerRequest(params.game, locals, (_, game) => gameFilesOf(locals.root).uploads(game).drop(params.upload));
};
