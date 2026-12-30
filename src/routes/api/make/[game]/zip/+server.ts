import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { GameError } from "../../../../../features/games/games.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerChange } from "../maker.server.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => {
    if (game.state === "taken_down") throw new GameError(pickMakerWords(asked()).questions.locked);
    return gameFilesOf(locals.root)
      .uploads(game)
      .start(await bodyOf(request));
  });
});
