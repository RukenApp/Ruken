import { editionsOf } from "../../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { newGamesOpen } from "../../../../../new-games.server.ts";
import { makerChange } from "../../../maker.server.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

/** Sends a version for a check. */
export const POST: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, game => editionsOf(game).send(params.edition, newGamesOpen));
});
