import { updatesOf } from "../../../../../../../features/games/games.ts";
import { updateForMaker } from "../../../../../../../features/studio/studio.ts";
import { problem, readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const DELETE = onGame(async ({ event, game }) => {
  await updatesOf(game).remove(event.params.id!);
  return Response.json({ removed: true });
});

export const PATCH = onGame(async ({ event, game }) => {
  const body = await readJson(event.request);
  if (!body) return problem(400, "That didn't work. Try again.");
  const post = await updatesOf(game).save(body, event.params.id);
  return Response.json(updateForMaker(post));
});
