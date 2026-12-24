import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../../../features/games/games.ts";
import { makingExtras } from "../../../../../../../features/store/store.ts";
import { pickSellingWords } from "../../../../../../../lib/words/selling/index.ts";
import { bodyOf, makerChange, noStore } from "../../../maker.server.ts";

/** Sent for a check as the page showed it, or out of the store at once, or back in it as it was accepted, which need none. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals.viewer.userId, async game => {
    const { action, shown = null } = await bodyOf(request), making = makingExtras(locals.root.files, game), which = { id: params.extra };
    if (action === "send") return making.send(which, shown);
    if (action !== "take-off" && action !== "put-back") throw new GameError(pickSellingWords("en").failed);
    return making.setOff(which, action === "take-off");
  });
};
