import { deleteRemoved, editionsOf } from "../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange, noStore } from "../../maker.server.ts";

export const PATCH: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => editionsOf(game).change(params.edition, await bodyOf(request)));
};

export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game =>
    deleteRemoved(locals.root.files, await editionsOf(game).throwAway(params.edition)),
  );
};
