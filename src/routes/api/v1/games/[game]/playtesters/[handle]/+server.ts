import { computerPlaytests } from "../../../../../../../features/playtest/playtest.ts";
import { problem, readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

const decide = onGame(async ({ game, event, userId }) => {
  const tests = computerPlaytests(event.locals.root);
  const room = await tests.pageFor(game.slug, userId);
  const choice = event.request.method === "POST" ? (await readJson(event.request))?.action : null;
  if (event.request.method === "POST" && choice !== "yes" && choice !== "no") return problem(400, "Choose yes or no.");
  const action = choice === "yes" || choice === "no" ? choice : "stop";
  const people = action === "stop" ? room.playing : room.waiting;
  const person = people.find(row => row.handle === event.params.handle);
  if (!person) return problem(404, "We can't find that player.");
  return Response.json(await tests.manage(game.slug, userId, { id: person.id, action }));
});

export const POST = decide;
export const DELETE = decide;
