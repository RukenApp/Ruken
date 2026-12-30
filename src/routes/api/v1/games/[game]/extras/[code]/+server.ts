import { makingExtras } from "../../../../../../../features/store/store.ts";
import { readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const PATCH = onGame(async ({ event, game }) =>
  Response.json(
    await makingExtras(event.locals.root.files, game).change(
      { code: event.params.code! },
      (await readJson(event.request)) ?? {},
    ),
  ),
);

export const DELETE = onGame(async ({ event, game }) => {
  await makingExtras(event.locals.root.files, game).remove({ code: event.params.code! });
  return Response.json({ removed: true });
});
