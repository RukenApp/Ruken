import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { recordClips } from "../../../../../../features/games/games.ts";
import { onGame } from "../../game-call.server.ts";

export const POST = onGame(async ({ service, game, userId, event }) => {
  if (game.state === "taken_off" && (!game.livePullId || game.changedAt)) {
    await recordClips(event.locals.root.files, game.id);
    await gameFilesOf(event.locals.root).pull(game, true);
    return;
  }
  await service.putBack(game.slug, userId);
});
