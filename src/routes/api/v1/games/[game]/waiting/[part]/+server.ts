import { clipsOf, clipShape } from "../../../../../../../features/games/games.ts";
import { problem } from "../../../../api.server.ts";
import { onGame } from "../../../game-call.server.ts";

export const DELETE = onGame(async ({ event, game, service, userId }) => {
  const part = event.params.part!;
  const shape = part === "age" ? null : clipShape(part);
  if (game.state !== "live") return problem(400, "This game isn't live.");
  if (!shape) {
    if (game.heldAgeRating) await service.takeBackHeld(game.slug, userId, "age_rating");
    return;
  }
  const clips = clipsOf(event.locals.root, game, shape);
  const first = (await clips.list()).find(clip => clip.held && clip.position === 0);
  if (first) await clips.remove(first.key);
});
