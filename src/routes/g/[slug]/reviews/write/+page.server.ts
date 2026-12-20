import { error, redirect } from "@sveltejs/kit";
import { reviewsSlot } from "../../reviews-slot.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url, parent, params }) => {
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname));
  const { game } = await parent();
  if (game.state !== "ready") error(404);
  const reviews = await reviewsSlot(params.slug, locals);
  if (!reviews) error(404);
  return { reviews };
};
