import type { RequestHandler } from "./$types";
import { makingExtras } from "../../../../../features/store/store.ts";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/** A new extra, with the answer to Studio's first question. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingExtras(locals.root.files, game).add(await bodyOf(request)),
  );
});
