import { captureException } from "@sentry/sveltekit";
import type { RequestEvent } from "@sveltejs/kit";
import { daysOf, deeperOpen, numbers } from "../../../../features/games/games.ts";
import { reportedNumbers, reportsOpen } from "../../../../features/kit/kit.ts";
import { earnedIn, madeIn } from "../../../../features/money/money.ts";
import { scoreSince } from "../../../../features/reviews/reviews.ts";
import { roomGame } from "../../../../features/studio/studio.ts";
import { isOff } from "../../../../lib/hidden.ts";
import { earned, owned } from "../../studio.server.ts";

/** What the page shows, and what its spreadsheet has. */
export async function shownNumbers(event: RequestEvent) {
  const { game, userId } = await owned(event, event.params.game!);
  const asked = event.url.searchParams.get("period");
  const period = asked === "28d" || asked === "12m" || asked === "all" ? asked : "7d";
  const { studio } = event.locals,
    days = daysOf(period, null),
    looks = !!studio && studio.role !== "owner",
    shut = isOff(event.locals.root, "store");
  // The other numbers still show when these can't be read.
  const failed = (cause: unknown) => {
    captureException(cause);
    return "failed" as const;
  };
  const [figures, sum, made, scored, reported] = await Promise.all([
    numbers(game.slug, userId, period, { deeper: deeperOpen(event.locals.root) }),
    // A game that was off and came back starts its other numbers again. What it earned before still counts.
    // What it earns is for its Owners.
    looks || shut ? null : earned(event.locals, () => earnedIn(game, userId, days)),
    looks || shut ? null : earned(event.locals, () => madeIn(game, userId, days)),
    isOff(event.locals.root, "reviews")
      ? null
      : scoreSince(game.id, period === "all" ? null : days.start).then(score => (score.all ? score : null), failed),
    reportsOpen(event.locals.root) ? reportedNumbers(game, period).catch(failed) : null,
  ]);
  return { game: roomGame(game), figures, earned: sum, made, scored, reported, looks };
}
