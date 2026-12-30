import { makingAchievements } from "../../../../../../../features/kit/kit.ts";
import { readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const PATCH = onGame(async ({ event, game }) =>
  Response.json(
    await makingAchievements(game).change({ code: event.params.code! }, (await readJson(event.request)) ?? {}),
  ),
);

export const DELETE = onGame(async ({ event, game }) => {
  await makingAchievements(game).remove({ code: event.params.code! });
  return Response.json({ removed: true });
});
