import type { RequestHandler } from "./$types";
import { makingAchievements } from "../../../../../features/kit/kit.ts";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/** A new achievement, with the answer to Studio's first question. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => makingAchievements(game).add(await bodyOf(request)));
});
