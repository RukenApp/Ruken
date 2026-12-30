import { createChecks } from "../../../../../../features/checks/checks.ts";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";

/** A maker asks a different person to look at a game staff sent back or took down. */
export const POST = onGame(async ({ event, game, userId }) => {
  await createChecks(event.locals.root).askAgain(
    userId,
    game.slug,
    (await readJson(event.request))?.words,
    newGamesOpen,
    game.hand,
  );
});
