import type { RequestHandler } from "./$types";
import { makingSignals, reportsOpen } from "../../../../../features/kit/kit.ts";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

/** A new stat or event, or a stopped one that starts again. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingSignals(game, reportsOpen(locals.root)).add(await bodyOf(request)),
  );
});
