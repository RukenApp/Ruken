import { ALL, computerPlaytests } from "../../../../../../../features/playtest/playtest.ts";
import { problem, readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

const decide = onGame(async ({ game, event, userId, caller: { personId } }) => {
  const tests = computerPlaytests(event.locals.root);
  const choice = event.request.method === "POST" ? (await readJson(event.request))?.action : null;
  if (event.request.method === "POST" && choice !== "yes" && choice !== "no") return problem(400, "Choose yes or no.");
  const action = choice === "yes" || choice === "no" ? choice : "stop";
  const state = action === "stop" ? "in" : "asked";
  const id = await tests.findPerson(game.slug, userId, event.params.handle ?? "", state, personId);
  if (!id) return problem(404, "We can't find that player.");
  return Response.json(await tests.manage(game.slug, userId, { id, action }, personId, ALL));
});

export const POST = decide;
export const DELETE = decide;
