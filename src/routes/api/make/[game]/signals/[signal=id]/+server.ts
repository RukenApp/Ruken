import type { RequestHandler } from "./$types";
import { makingSignals, reportsOpen } from "../../../../../../features/kit/kit.ts";
import { makerChange, noStore } from "../../maker.server.ts";

/** Stops a stat or an event. The numbers it has stay. */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => makingSignals(game, reportsOpen(locals.root)).stop({ id: params.signal }));
};
