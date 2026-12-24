import type { RequestHandler } from "./$types";
import { makingAchievements } from "../../../../../../features/kit/kit.ts";
import { bodyOf, makerChange, noStore } from "../../maker.server.ts";

export const PATCH: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => makingAchievements(game).change({ id: params.award }, await bodyOf(request)));
};

/** Deletes a new achievement, or the change beside one that players can earn. */
export const DELETE: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => makingAchievements(game).remove({ id: params.award }));
};
