import { GameError, gamesBy, slugOf } from "../../../../features/games/games.ts";
import { api, gameProblem, maker, problem, readJson } from "../api.server.ts";
import { gameList, gameView, readGame } from "./game-view.server.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  return Response.json({ games: await gameList(userId) });
});

export const POST = api(async event => {
  const { userId, hand } = await maker(event);
  const body = await readJson(event.request);
  if (typeof body?.name !== "string") return problem(400, "Say the game's name.");
  try {
    const service = gamesBy(hand);
    const base = slugOf(body.name);
    const { slug } =
      (await service.justBegun(userId, body.name)) ??
      (await service.createGame(userId, body.name, base ? await service.freeSlug(base) : undefined));
    return Response.json(gameView(await readGame(slug, userId)), { status: 201 });
  } catch (error) {
    if (error instanceof GameError) return gameProblem(error, { field: "name" });
    throw error;
  }
});
