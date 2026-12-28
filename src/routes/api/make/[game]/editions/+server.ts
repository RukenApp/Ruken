import { editionsOf } from "../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

/** Adds a version players can pick, beside the one for everyone. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => editionsOf(game).add(await bodyOf(request)));
};
