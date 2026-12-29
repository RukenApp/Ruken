import { editionsOf } from "../../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../../../new-games.server.ts";
import { makerChange, noStore } from "../../../maker.server.ts";

/** Sends a version for a check. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, game => editionsOf(game).send(params.edition, newGamesOpen));
};
