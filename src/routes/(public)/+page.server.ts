import { redirect } from "@sveltejs/kit";
import { feedOf } from "../../features/feed/feed.ts";
import { glanceOf, rukenGameTiles } from "../../features/games/games.ts";
import { homePick } from "../../features/pages/home/picks.ts";
import { systemClock } from "../../lib/clock.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, parent }) => {
  if (locals.viewer) redirect(307, "/feed");
  const [pick, { languages }] = await Promise.all([
    homePick({ shown: (slugs) => feedOf(locals.root).shown(slugs), glanceOf, clock: systemClock }),
    parent(),
  ]);
  return { pick, games: rukenGameTiles(languages) };
};
