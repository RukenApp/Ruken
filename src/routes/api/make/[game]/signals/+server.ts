import type { RequestHandler } from "./$types";
import { makingSignals, reportsOpen } from "../../../../../features/kit/kit.ts";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

/** A new stat or event, or a stopped one that starts again. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => makingSignals(game, reportsOpen(locals.root)).add(await bodyOf(request)));
};
