import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { text } from "../../../../../features/games/games.ts";
import { makerHeaders, bodyOf, makerRequest } from "../maker.server.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals, request, url, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  if (!locals.viewer) return new Response(null, { status: 401, headers: makerHeaders });
  const { userId } = locals.viewer;
  return makerRequest(params.game, locals, async () =>
    gameFilesOf(locals.root).branchesOf(userId, text((await bodyOf(request)).repo)),
  );
};
