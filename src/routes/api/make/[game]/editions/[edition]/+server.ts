import { deleteRemoved, editionsOf } from "../../../../../../features/games/games.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const PATCH: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => editionsOf(game).change(params.edition, await bodyOf(request)));
});

export const DELETE: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, async game =>
    deleteRemoved(locals.root.files, await editionsOf(game).throwAway(params.edition)),
  );
});
