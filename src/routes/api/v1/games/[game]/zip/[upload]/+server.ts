import { gameFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import { newGamesOpen } from "../../../../../new-games.server.ts";
import { onGame } from "../../../game-call.server.ts";
import { pickId, pickView } from "../../../pick-view.server.ts";

export const POST = onGame(async ({ game, event }) => {
  // The files of a version players pick wait for nobody until its maker sends it.
  const version = event.url.searchParams.get("version");
  if (version) {
    await gameFilesOf(event.locals.root).land(game, event.params.upload!, newGamesOpen, await pickId(game, version));
    return Response.json(await pickView(game, version));
  }
  // New files for a game that waits go to a person as they are.
  if (game.pendingSince) await newGamesOpen();
  await gameFilesOf(event.locals.root).land(game, event.params.upload!, newGamesOpen);
});

export const DELETE = onGame(async ({ game, event }) =>
  gameFilesOf(event.locals.root).uploads(game).drop(event.params.upload!),
);
