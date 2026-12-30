import { editionsOf } from "../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/** Adds a version players can pick, beside the one for everyone. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => editionsOf(game).add(await bodyOf(request)));
});
