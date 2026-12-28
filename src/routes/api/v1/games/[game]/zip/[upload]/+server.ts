import { gameFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import { newGamesOpen } from "../../../../../new-games.server.ts";
import { onGame } from "../../../game-call.server.ts";

export const POST = onGame(async ({ game, event }) => {
  // New files for a game that waits go to a person as they are.
  if (game.pendingSince) await newGamesOpen();
  await gameFilesOf(event.locals.root).land(game, event.params.upload!, newGamesOpen);
});

export const DELETE = onGame(async ({ game, event }) => gameFilesOf(event.locals.root).uploads(game).drop(event.params.upload!));
