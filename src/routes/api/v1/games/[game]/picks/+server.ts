import { editionsOf } from "../../../../../../features/games/games.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { pickRows, pickView } from "../../pick-view.server.ts";

export const GET = onGame(async ({ game }) => Response.json({ picks: await pickRows(game) }));

export const POST = onGame(async ({ event, game }) => {
  const { name, says, grownUps } = (await readJson(event.request)) ?? {};
  const { code } = await editionsOf(game).add({ name, line: says, adults: grownUps });
  return Response.json(await pickView(game, code), { status: 201 });
});
