import { editionsOf } from "../../../../../../../../features/games/games.ts";
import { newGamesOpen } from "../../../../../../new-games.server.ts";
import { onGame } from "../../../../game-call.server.ts";
import { pickView } from "../../../../pick-view.server.ts";

export const POST = onGame(async ({ event, game }) => {
  await editionsOf(game).send(event.params.pick!, newGamesOpen);
  return Response.json(await pickView(game, event.params.pick!));
});
