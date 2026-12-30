import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../../../features/games/games.ts";
import { makingAchievements, reportsOpen } from "../../../../../../../features/kit/kit.ts";
import { asked } from "../../../../../../../lib/words/asked.ts";
import { pickSellingWords } from "../../../../../../../lib/words/selling/index.ts";
import { bodyOf, makerChange, noStore } from "../../../maker.server.ts";

/** Sent for a check as the page showed it, once Ruken keeps what players earn, or retired at once and for good, which needs none. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    const { action, shown = null } = await bodyOf(request),
      which = { id: params.award };
    const making = makingAchievements(game, { open: reportsOpen(locals.root) });
    if (action === "send") return making.send(which, shown);
    if (action !== "retire") throw new GameError(pickSellingWords(asked()).failed);
    return making.retire(which);
  });
};
