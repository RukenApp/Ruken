import { captureException } from "@sentry/sveltekit";
import { daysOf, numbers } from "../../../../features/games/games.ts";
import { reportedNumbers, reportsOpen } from "../../../../features/kit/kit.ts";
import { earnedIn } from "../../../../features/money/money.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { earned, owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, userId } = await owned(event, event.params.game);
  const asked = event.url.searchParams.get("period");
  const period = asked === "28d" || asked === "12m" || asked === "all" ? asked : "7d";
  const { studio } = event.locals, looks = studio?.role === "numbers", owns = !studio || studio.role === "owner";
  const [figures, made, reported] = await Promise.all([
    numbers(game.slug, userId, period),
    // A game that was off and came back starts its other numbers again. What it earned before still counts.
    // What it earns is for its Owners.
    !owns ? null : earned(event.locals, () => earnedIn(game, userId, daysOf(period, null))),
    // The other numbers still show when these can't be read.
    reportsOpen(event.locals.root) ? reportedNumbers(game, period).catch(cause => {
      captureException(cause);
      return "failed" as const;
    }) : null,
  ]);
  return { menu: false, game: roomGame(game), figures, earned: made, reported, looks };
};
