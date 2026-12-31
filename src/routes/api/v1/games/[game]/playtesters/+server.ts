import { ALL, computerPlaytests } from "../../../../../../features/playtest/playtest.ts";
import { problem, readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game, event, userId, caller }) =>
  Response.json(await computerPlaytests(event.locals.root).pageFor(game.slug, userId, caller.personId, ALL)),
);

export const PATCH = onGame(async ({ game, event, userId, caller }) => {
  const body = await readJson(event.request);
  if (typeof body?.asking !== "boolean") return problem(400, "Choose on or off.");
  const tests = computerPlaytests(event.locals.root);
  return Response.json(await tests.manage(game.slug, userId, { asking: body.asking }, caller.personId, ALL));
});
