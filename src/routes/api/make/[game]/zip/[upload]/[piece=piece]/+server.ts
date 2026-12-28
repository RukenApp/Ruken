import { gameFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import type { RequestHandler } from "./$types";
import { makerRequest, noStore } from "../../../maker.server.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerRequest(params.game, locals.viewer.userId, (_, game) =>
    gameFilesOf(locals.root).uploads(game).part(params.upload, Number(params.piece), request));
};
