import { makingAchievements } from "../../../../../../../../features/kit/kit.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Retired at once and for good. It needs no check. */
export const POST = onGame(async ({ event, game }) => {
  const { action } = await readJson(event.request) ?? {};
  if (action !== "retire") return problem(400, pickSellingWords("en").failed);
  return Response.json(await makingAchievements(game).retire({ code: event.params.code! }));
});
