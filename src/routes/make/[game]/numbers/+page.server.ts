import { numbers } from "../../../../features/games/games.ts";
import { reportedNumbers, reportsOpen } from "../../../../features/kit/kit.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, userId } = await owned(event, event.params.game);
  const asked = event.url.searchParams.get("period");
  const period = asked === "28d" || asked === "12m" || asked === "all" ? asked : "7d";
  const [figures, reported] = await Promise.all([
    numbers(game.slug, userId, period), reportsOpen(event.locals.root) ? reportedNumbers(game, period) : null,
  ]);
  return { menu: false, game: roomGame(game), figures, reported };
};
