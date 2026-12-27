import { deeperOpen, numbers } from "../../../../../../features/games/games.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ event, game, userId }) => {
  const days = event.url.searchParams.get("days") ?? "7";
  const period = days === "7" ? "7d" : days === "28" ? "28d" : days === "365" ? "12m" : days === "all" ? "all" : null;
  if (!period) return problem(400, "Choose 7, 28, 365 or all.");
  return Response.json(await numbers(game.slug, userId, period, { deeper: deeperOpen(event.locals.root) }));
});
