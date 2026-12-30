import { GameError } from "../../../../../../features/games/games.ts";
import { asked } from "../../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";
import { sendVersion } from "../../../../new-version.server.ts";
import { bodyOf, makerChange } from "../../maker.server.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

export const POST: RequestHandler = signedIn(async ({ request, locals, params }) => {
  return makerChange(params.game, locals, async game => {
    if (game.state !== "live") throw new GameError(pickMakerWords(asked()).questions.live);
    await sendVersion(locals, game, (await bodyOf(request)).post);
  });
});
