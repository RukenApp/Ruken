import { api, maker, readJson } from "../../api.server.ts";
import { change } from "../change.server.ts";
import { cleanUp, onGame } from "../game-call.server.ts";
import { gameView, readGame } from "../game-view.server.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  return Response.json(gameView(await readGame(event.params.game, userId)));
});

export const PATCH = onGame(async call => change(call, await readJson(call.event.request)));

export const DELETE = onGame(async ({ event, game, service, userId }) => {
  await cleanUp(event.locals.root.files, await service.throwAway(game.slug, userId));
  return Response.json({ thrownAway: true, game: game.slug, name: game.name });
});
