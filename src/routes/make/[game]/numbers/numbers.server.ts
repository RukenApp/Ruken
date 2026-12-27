import { captureException } from "@sentry/sveltekit";
import type { RequestEvent } from "@sveltejs/kit";
import { daysOf, deeperOpen, numbers } from "../../../../features/games/games.ts";
import { reportedNumbers, reportsOpen } from "../../../../features/kit/kit.ts";
import { earnedIn } from "../../../../features/money/money.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { earned, owned } from "../../studio.server.ts";

/** What the page shows, and what its spreadsheet has. */
export async function shownNumbers(event: RequestEvent) {
  const { game, userId } = await owned(event, event.params.game!);
  const asked = event.url.searchParams.get("period");
  const period = asked === "28d" || asked === "12m" || asked === "all" ? asked : "7d";
  const [figures, made, reported] = await Promise.all([
    numbers(game.slug, userId, period, { deeper: deeperOpen(event.locals.root) }),
    // A game that was off and came back starts its other numbers again. What it earned before still counts.
    earned(event.locals, () => earnedIn(game, userId, daysOf(period, null))),
    // The other numbers still show when these can't be read.
    reportsOpen(event.locals.root) ? reportedNumbers(game, period).catch(cause => {
      captureException(cause);
      return "failed" as const;
    }) : null,
  ]);
  return { game: roomGame(game), figures, earned: made, reported };
}
