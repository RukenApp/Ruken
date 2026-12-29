import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../features/games/games.ts";
import { makersPulse, pressedPulse, pulseOpen, setPlayingNow } from "../../../../../features/play/play.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

/** Shows how many are playing a maker's own game, or stops, and answers what their card says now. It isn't there until the owner opens it. */
export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!pulseOpen(locals.root)) return new Response(null, { status: 404, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    const { on } = await bodyOf(request);
    if (typeof on !== "boolean") throw new GameError(pickMakerWords(asked()).questions.invalid);
    await setPlayingNow(game.id, on);
    return { pulse: await pressedPulse(makersPulse(locals.root, { id: game.id, on })) };
  });
};
