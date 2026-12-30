import { gameFilesOf } from "../../../../../../../../features/gamefiles/gamefiles.ts";
import { onGame } from "../../../../game-call.server.ts";

export const PUT = onGame(async ({ game, event }) => {
  await gameFilesOf(event.locals.root)
    .uploads(game)
    .part(event.params.upload!, Number(event.params.piece), event.request);
  return Response.json({ part: Number(event.params.piece) });
});
