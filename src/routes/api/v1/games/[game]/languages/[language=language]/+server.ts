import { makingLanguages } from "../../../../../../../features/languages/languages.ts";
import { readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const PATCH = onGame(async ({ event, game }) =>
  Response.json(
    await makingLanguages(game, event.locals.root).say(event.params.language!, (await readJson(event.request)) ?? {}),
  ),
);

export const DELETE = onGame(async ({ event, game }) => {
  await makingLanguages(game, event.locals.root).remove(event.params.language!);
  return Response.json({ removed: true });
});
