import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../../../features/games/games.ts";
import { makingExtras } from "../../../../../../../features/store/store.ts";
import { asked } from "../../../../../../../lib/words/asked.ts";
import { pickSellingWords } from "../../../../../../../lib/words/selling/index.ts";
import { bodyOf, makerChange } from "../../../maker.server.ts";
import { signedIn } from "../../../../../../../lib/server/from-here.ts";

/** Sent for a check as the page showed it, or out of the store at once, or back in it as it was accepted, which need none. */
export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => {
    const { action, shown = null } = await bodyOf(request),
      making = makingExtras(locals.root.files, game),
      which = { id: params.extra };
    if (action === "send") return making.send(which, shown);
    if (action !== "take-off" && action !== "put-back") throw new GameError(pickSellingWords(asked()).failed);
    return making.setOff(which, action === "take-off");
  });
});
