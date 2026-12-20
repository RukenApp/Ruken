import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { readSort, talksOf } from "../../../../features/talks/talks.ts";
import { systemClock } from "../../../../lib/clock.ts";

export const load: PageServerLoad = async ({ locals, params, parent, url }) => {
  const { game } = await parent();
  if (game.state !== "ready") error(404);
  const sort = readSort(url.searchParams) ?? error(400);
  const list = await talksOf(locals.viewer, params.slug, sort);
  if (!list) error(404);
  return { list, sort, name: game.name, now: systemClock.epochMs() };
};
