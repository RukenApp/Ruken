import { error } from "@sveltejs/kit";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import { githubSendOf } from "../../../features/gamefiles/gamefiles.ts";
import { makerGameCount } from "../../../features/games/games.ts";
import { noticesOpen } from "../../../features/notices/notices.ts";
import { historyOpen, mayUse, studiosOpen, teamView, usingOpen } from "../../../features/studios/studios.ts";
import { pickNoticesWords } from "../../../lib/words/notices/index.ts";
import { maker } from "../studio.server.ts";
import { keepAs } from "../page/editor.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root, person, studio } = event.locals;
  if (!historyOpen(root)) error(404);
  const { userId, name, handle } = maker(event, "private, no-store");
  const [games, keys, github, view] = await Promise.all([
    makerGameCount(userId),
    accountsOf(root).helperKeysOf(person!.userId, userId),
    githubSendOf(userId),
    studio && teamView(person!.userId, studio.id),
  ]);
  // What Ruken emails them about is their own, whichever studio they work in.
  const { title, tile: line } = pickNoticesWords((await event.parent()).languages);
  return {
    menu: "computer",
    notices: noticesOpen(root) && person!.ageBand === "adult" ? { title, line } : null,
    keep: keepAs(event),
    name,
    // Only an Owner opens a studio's page editor.
    address: !studio || studio.role === "owner" ? handle : null,
    games,
    keys: keys.length,
    github: !!github,
    history: studio?.role !== "numbers",
    did: usingOpen(root) && !!studio && mayUse(studio),
    team: view
      ? {
          id: view.id,
          names: view.people.map(one => one.name).join(", "),
          people: view.people.length,
          asked: view.asked.length,
        }
      : null,
    start: !studio && studiosOpen(root) && (person!.ageBand === "adult" || !!person!.teams?.length),
  };
};
