import type { RequestHandler } from "./$types";
import { makingExtras } from "../../../../../../features/store/store.ts";
import { bodyOf, makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const PATCH: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingExtras(locals.root.files, game).change({ id: params.extra }, await bodyOf(request)),
  );
});

/** Deletes a new extra, or the change beside one that is in the store. */
export const DELETE: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingExtras(locals.root.files, game).remove({ id: params.extra }),
  );
});
