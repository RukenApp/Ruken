import { makingAchievements, reportsOpen } from "../../../../../../../../features/kit/kit.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Sent for a check, once Ruken keeps what players earn, or retired at once and for good, which needs none. `shown` is what the terminal showed of it. */
export const POST = onGame(async ({ event, game }) => {
  const { action, shown } = (await readJson(event.request)) ?? {};
  if (action !== "send" && action !== "retire") return problem(400, pickSellingWords("en").failed);
  const making = makingAchievements(game, { open: reportsOpen(event.locals.root) }),
    which = { code: event.params.code! };
  return Response.json(await (action === "send" ? making.send(which, shown) : making.retire(which)));
});
