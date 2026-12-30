import { makingExtras } from "../../../../../../../../features/store/store.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Sent for a check, or out of the store at once, or back in it as it was accepted, which need none. */
export const POST = onGame(async ({ event, game }) => {
  const { action } = (await readJson(event.request)) ?? {};
  if (action !== "send" && action !== "take-off" && action !== "put-back")
    return problem(400, pickSellingWords("en").failed);
  const making = makingExtras(event.locals.root.files, game),
    which = { code: event.params.code! };
  return Response.json(await (action === "send" ? making.send(which) : making.setOff(which, action === "take-off")));
});
