import type { RequestHandler } from "./$types";
import { GameError } from "../../../../../../../features/games/games.ts";
import { makingLanguages } from "../../../../../../../features/languages/languages.ts";
import { asked } from "../../../../../../../lib/words/asked.ts";
import { pickLanguagesWords } from "../../../../../../../lib/words/gamelanguages/index.ts";
import { bodyOf, makerChange, noStore } from "../../../maker.server.ts";

/** Sent for a check as the page showed it, taken off the page at once, or our AI asked for the lines that are missing. */
export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    const { action, seen = null } = await bodyOf(request),
      making = makingLanguages(game, locals.root);
    if (action === "send") return making.send(params.language, seen);
    if (action === "translate") return making.translate(params.language);
    if (action !== "take-off") throw new GameError(pickLanguagesWords(asked()).wrong.failed);
    return making.takeOff(params.language);
  });
};
