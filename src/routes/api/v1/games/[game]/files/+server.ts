import { readJson } from "../../../api.server.ts";
import { changeFiles } from "../../change.server.ts";
import { cleanUp, onGame } from "../../game-call.server.ts";

export const PATCH = onGame(async call => {
  const body = await readJson(call.event.request);
  return changeFiles(call, body?.files ?? body);
});

export const DELETE = onGame(async ({ game, event, userId, service }) => {
  const keys = await service.deleteLeftFiles(game.slug, userId);
  await cleanUp(event.locals.root.files, keys);
});
