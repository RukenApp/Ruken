import { makingAchievements } from "../../../../../../../../features/kit/kit.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Sent for a check, or retired at once and for good, which needs none. */
export const POST = onGame(async ({ event, game }) => {
  const { action } = await readJson(event.request) ?? {};
  if (action !== "send" && action !== "retire") return problem(400, pickSellingWords("en").failed);
  return Response.json(await makingAchievements(game)[action]({ code: event.params.code! }));
});
