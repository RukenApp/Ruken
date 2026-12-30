import { updatesOf } from "../../../../../../features/games/games.ts";
import { updateForMaker } from "../../../../../../features/studio/studio.ts";
import { problem, readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game }) =>
  Response.json({ updates: (await updatesOf(game).list()).map(updateForMaker) }),
);

export const POST = onGame(async ({ event, game }) => {
  const body = await readJson(event.request);
  if (!body) return problem(400, "That didn't work. Try again.");
  const post = await updatesOf(game).save(body);
  return Response.json(updateForMaker(post), { status: 201 });
});
