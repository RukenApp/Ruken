import type { RequestHandler } from "./$types";
import { makingAchievements } from "../../../../../../features/kit/kit.ts";
import { bodyOf, makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const PATCH: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingAchievements(game).change({ id: params.award }, await bodyOf(request)),
  );
});

/** Deletes a new achievement, or the change beside one that players can earn. */
export const DELETE: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, async game => makingAchievements(game).remove({ id: params.award }));
});
