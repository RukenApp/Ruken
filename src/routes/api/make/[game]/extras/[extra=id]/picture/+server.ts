import type { RequestHandler } from "./$types";
import { makingExtras } from "../../../../../../../features/store/store.ts";
import { makerChange, noStore } from "../../../maker.server.ts";

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game =>
    makingExtras(locals.root.files, game).picture({ id: params.extra }, request));
};
