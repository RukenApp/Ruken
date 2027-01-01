import { version } from "$app/env";
import { redirect } from "@sveltejs/kit";
import { feedOf } from "../../features/feed/feed.ts";
import { glanceOf, rukenGameTiles } from "../../features/games/games.ts";
import { homePick, type HomePickDeps } from "../../features/pages/home/picks.ts";
import { systemClock } from "../../lib/clock.ts";
import { watched } from "../../lib/server/alarm.ts";
import { sharedAnswer } from "../../lib/server/shared-answer.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, parent, url }) => {
  // A member opening ruken.io wants the feed. Pressing Ruken's own name (`/?home`) asks for this page.
  if (locals.viewer && !url.searchParams.has("home")) redirect(307, "/feed");
  const read = (late?: HomePickDeps["late"]) =>
    homePick({
      shown: slugs => feedOf(locals.root).shown(slugs),
      glanceOf,
      clock: systemClock,
      log: watched(locals.root),
      late,
    });
  const [pick, { languages }] = await Promise.all([
    // A game that was taken down leaves Home within these minutes, and its own page at once.
    locals.root.auth.production
      ? sharedAnswer(`home-pick/${version}`, 15 * 60, read, locals.root.runInBackground)
      : read(),
    parent(),
  ]);
  return { pick, games: rukenGameTiles(languages) };
};
