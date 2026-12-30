import { computerPlaytests } from "../../../../../../features/playtest/playtest.ts";
import { problem, readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game, event, userId }) =>
  Response.json(await computerPlaytests(event.locals.root).pageFor(game.slug, userId)),
);

export const PATCH = onGame(async ({ game, event, userId }) => {
  const body = await readJson(event.request);
  if (typeof body?.asking !== "boolean") return problem(400, "Choose on or off.");
  return Response.json(await computerPlaytests(event.locals.root).manage(game.slug, userId, { asking: body.asking }));
});
