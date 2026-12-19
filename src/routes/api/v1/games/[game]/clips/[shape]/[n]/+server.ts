import { clipsOf, clipShape } from "../../../../../../../../features/games/games.ts";
import { problem } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

export const DELETE = onGame(async ({ event, game }) => {
  const clips = clipsOf(event.locals.root, game, clipShape(event.params.shape!));
  const item = (await clips.list()).findLast(row => row.position === Number(event.params.n));
  if (!item) return problem(404, "We can't find that clip.");
  await clips.remove(item.key);
  return Response.json({ removed: true });
});
