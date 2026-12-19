import { cleanUp, onGame } from "../../game-call.server.ts";

export const POST = onGame(async ({ service, game, userId, event }) => {
  await cleanUp(event.locals.root.files, await service.takeOff(game.slug, userId));
});
