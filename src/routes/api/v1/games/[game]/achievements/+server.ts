import { withReasons } from "../../../../../../features/checks/checks.ts";
import { makingAchievements } from "../../../../../../features/kit/kit.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game }) =>
  Response.json({ achievements: await withReasons(game, await makingAchievements(game).list()) }),
);

export const POST = onGame(async ({ event, game }) =>
  Response.json(await makingAchievements(game).add((await readJson(event.request)) ?? {}), { status: 201 }),
);
