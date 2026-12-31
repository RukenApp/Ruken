import { captureException } from "@sentry/sveltekit";
import { daysOf, deeperOpen, numbers } from "../../../../../../features/games/games.ts";
import { scoreSince } from "../../../../../../features/reviews/reviews.ts";
import { isOff } from "../../../../../../lib/hidden.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ event, game, userId }) => {
  const days = event.url.searchParams.get("days") ?? "7";
  const period = days === "7" ? "7d" : days === "28" ? "28d" : days === "365" ? "12m" : days === "all" ? "all" : null;
  if (!period) return problem(400, "Choose 7, 28, 365 or all.");
  const { root } = event.locals;
  const [figures, score] = await Promise.all([
    numbers(game.slug, userId, period, { deeper: deeperOpen(root) }),
    isOff(root, "reviews")
      ? null
      : scoreSince(game.id, period === "all" ? null : daysOf(period, null).start).catch((cause: unknown) => {
          captureException(cause);
          return "failed" as const;
        }),
  ]);
  if (figures.state !== "ready") return Response.json(figures);
  const reviews = score === "failed" || score?.all ? { reviews: score } : {};
  // JSON leaves out what is undefined.
  const early = isOff(root, "early") && {
    newWishlists: undefined,
    change: { ...figures.change, newWishlists: undefined },
  };
  return Response.json({ ...figures, ...early, ...reviews });
});
