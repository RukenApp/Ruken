import { redirect } from "@sveltejs/kit";
import { feedOf } from "../../features/feed/feed.ts";
import { glanceOf, rukenGameTiles } from "../../features/games/games.ts";
import { homePick } from "../../features/pages/home/picks.ts";
import { systemClock } from "../../lib/clock.ts";
import { watched } from "../../lib/server/alarm.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, parent, url }) => {
  // A member opening ruken.io wants the feed. Pressing Ruken's own name (`/?home`) asks for this page.
  if (locals.viewer && !url.searchParams.has("home")) redirect(307, "/feed");
  const [pick, { languages }] = await Promise.all([
    homePick({
      shown: slugs => feedOf(locals.root).shown(slugs),
      glanceOf,
      clock: systemClock,
      log: watched(locals.root),
    }),
    parent(),
  ]);
  return { pick, games: rukenGameTiles(languages) };
};
