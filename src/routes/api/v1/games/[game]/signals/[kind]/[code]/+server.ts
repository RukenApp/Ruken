import { makingSignals, reportsOpen } from "../../../../../../../../features/kit/kit.ts";
import { pickSellingWords } from "../../../../../../../../lib/words/selling/index.ts";
import { problem } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

/** Stops one. A stat and an event may share a code, so the address says which of the two it is. */
export const DELETE = onGame(async ({ event, game }) => {
  const { kind, code } = event.params;
  if (kind !== "stat" && kind !== "event") return problem(404, pickSellingWords("en").missing);
  return Response.json(await makingSignals(game, reportsOpen(event.locals.root)).stop({ kind, code: code! }));
});
