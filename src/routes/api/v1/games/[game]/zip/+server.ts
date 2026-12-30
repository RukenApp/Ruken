import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { GameError } from "../../../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../../../lib/words/maker/index.ts";
import { countUpload, readJson } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";

export const POST = onGame(async ({ game, event, caller }) => {
  if (game.state === "taken_down") throw new GameError(pickMakerWords("en").questions.locked);
  await countUpload(caller);
  return Response.json(
    await gameFilesOf(event.locals.root)
      .uploads(game)
      .start((await readJson(event.request)) ?? {}),
  );
});
