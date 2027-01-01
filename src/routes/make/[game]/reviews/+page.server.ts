import { error } from "@sveltejs/kit";
import { makerReviews, readPage } from "../../../../features/reviews/reviews.ts";
import { owned } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game } = await owned(event, event.params.game, "private, no-store");
  if (game.state !== "live") error(404);
  const { slug, name } = game;
  const page = readPage(event.url.searchParams);
  if (!page) error(400);
  const result = await makerReviews(event.locals.viewer!, slug, page.cursor);
  if (!result) error(404);
  return {
    menu: "computer",
    slug,
    name,
    reviews: result.reviews,
    next: result.cursor,
    looks: !!event.locals.studio && event.locals.studio.role !== "owner",
  };
};
