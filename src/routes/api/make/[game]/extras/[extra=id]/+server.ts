import type { RequestHandler } from "./$types";
import { makingExtras } from "../../../../../../features/store/store.ts";
import { bodyOf, makerChange, noStore } from "../../maker.server.ts";

export const PATCH: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game =>
    makingExtras(locals.root.files, game).change({ id: params.extra }, await bodyOf(request)));
};

/** Deletes a new extra, or the change beside one that is in the store. */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game =>
    makingExtras(locals.root.files, game).remove({ id: params.extra }));
};
