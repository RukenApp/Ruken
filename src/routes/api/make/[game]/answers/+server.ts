import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { GameError, isWhole, ownGameOr404 } from "../../../../../features/games/games.ts";
import { isOff } from "../../../../../lib/hidden.ts";
import { systemClock } from "../../../../../lib/clock.ts";
import { newGamesOpen } from "../../../new-games.server.ts";
import type { RequestHandler } from "./$types";
import { bodyOf, makerRequest } from "../maker.server.ts";
import { inAsked } from "../../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

const words = inAsked(pickMakerWords);

export const POST: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  const { userId } = viewer;
  const slug = params.game;
  return makerRequest(slug, locals, async (games, was) => {
    const input = await bodyOf(request);
    // A game can't be given a day to come out on while games that aren't out yet are off. One that has a day keeps it.
    if (input.question === "when" && input.release && !was.releasedAt && isOff(locals.root, "early"))
      throw new GameError(words.studio.failed);
    // New files for a game that waits go to a person as they are.
    if (input.question === "files" && was.pendingSince) await newGamesOpen();
    if (
      input.question === "files" &&
      input.madeWith === "unreal" &&
      was.madeWith !== "unreal" &&
      isOff(locals.root, "unreal")
    )
      throw new GameError(words.studio.failed);
    const saved = await games.answers(slug, userId, input);
    if (input.question === "files") {
      const game = await ownGameOr404(games, slug, userId);
      // While a change waits in a game that isn't whole, only what it is made with was saved. Its files stay.
      if (game.state !== "live" || !game.pendingSince || isWhole(game, systemClock))
        await gameFilesOf(locals.root).refresh(game, newGamesOpen);
    }
    return saved;
  });
});
