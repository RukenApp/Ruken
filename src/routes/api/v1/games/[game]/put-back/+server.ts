import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { recordClips } from "../../../../../../features/games/games.ts";
import { newGamesOpen } from "../../../../new-games.server.ts";
import { onGame } from "../../game-call.server.ts";

export const POST = onGame(async ({ service, game, userId, event }) => {
  if (game.state === "taken_off" && (!game.livePullId || game.changedAt)) {
    // This one goes to a person again, so it is a game being sent.
    await newGamesOpen();
    if (game.hand) await service.mustLook(game);
    await recordClips(event.locals.root.files, game.id);
    const files = gameFilesOf(event.locals.root);
    if (game.repoFullName) return files.pull(game, newGamesOpen, true).then(() => {});
    await files.settle(game, newGamesOpen);
  }
  await service.putBack(game.slug, userId);
});
