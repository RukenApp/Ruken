import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { GameError } from "../../../../../features/games/games.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange, noStore } from "../maker.server.ts";

export const POST: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer) return new Response(null, { status: 401, headers: noStore });
  return makerChange(params.game, locals, async game => {
    if (game.state === "taken_down") throw new GameError(pickMakerWords(asked()).questions.locked);
    return gameFilesOf(locals.root)
      .uploads(game)
      .start(await bodyOf(request));
  });
};
