import type { RequestHandler } from "./$types";
import { makingAchievements } from "../../../../../features/kit/kit.ts";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

/** A new achievement, with the answer to Studio's first question. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => makingAchievements(game).add(await bodyOf(request)));
};
