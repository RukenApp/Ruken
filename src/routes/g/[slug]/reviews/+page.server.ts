import { systemClock } from "../../../../lib/clock.ts";
import { pickReviewWords } from "../../../../lib/words/reviews/index.ts";
import { error } from "@sveltejs/kit";
import { reviewsSlot } from "../reviews-slot.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, url }) => {
  const { game, languages } = await parent();
  if (game.state !== "ready") error(404);
  const reviews = await reviewsSlot(params.slug, locals);
  if (!reviews) error(404);
  const w = pickReviewWords(languages);
  const notice = [w.deleted, w.saved, w.posted].find(text => text === url.searchParams.get("notice"));
  return { reviews, notice, soon: !!game.released && game.released > new Date(systemClock.epochMs()) };
};
