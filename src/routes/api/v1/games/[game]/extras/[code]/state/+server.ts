import { makingExtras } from "../../../../../../../../features/store/store.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Out of the store at once, or back in it as it was accepted. Neither needs a check. */
export const POST = onGame(async ({ event, game }) => {
  const { action } = await readJson(event.request) ?? {};
  if (action !== "take-off" && action !== "put-back") return problem(400, pickSellingWords("en").failed);
  return Response.json(await makingExtras(event.locals.root.files, game).setOff({ code: event.params.code! }, action === "take-off"));
});
