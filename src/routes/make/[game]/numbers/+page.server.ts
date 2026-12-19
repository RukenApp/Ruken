import { numbers } from "../../../../features/games/games.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, userId } = await owned(event, event.params.game);
  const period = event.url.searchParams.get("period");
  return { menu: false, game: roomGame(game), figures: await numbers(game.slug, userId,
    period === "28d" || period === "12m" || period === "all" ? period : "7d") };
};
