import type { RequestHandler } from "./$types";
import { makingSignals, reportsOpen } from "../../../../../../features/kit/kit.ts";
import { makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

/** Stops a stat or an event. The numbers it has stay. */
export const DELETE: RequestHandler = signedIn(async ({ locals, params }) => {
  return makerChange(params.game, locals, async game =>
    makingSignals(game, reportsOpen(locals.root)).stop({ id: params.signal }),
  );
});
