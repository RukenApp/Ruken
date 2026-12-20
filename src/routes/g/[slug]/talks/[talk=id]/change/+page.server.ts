import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { thread } from "../../../../../../features/talks/talks.ts";

export const load: PageServerLoad = async ({ locals, params, parent, url }) => {
  const { game } = await parent();
  if (game.state !== "ready") error(404);
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname));
  const talk = await thread(locals.viewer, params.talk);
  if (!talk?.mine || talk.hidden || talk.game.slug !== params.slug) error(404);
  return { name: game.name, talk };
};
