import type { RequestHandler } from "./$types";
import { makingExtras } from "../../../../../../../features/store/store.ts";
import { makerChange } from "../../../maker.server.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingExtras(locals.root.files, game).picture({ id: params.extra }, request),
  );
});
