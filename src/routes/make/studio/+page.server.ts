import { error } from "@sveltejs/kit";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import { githubSendOf } from "../../../features/gamefiles/gamefiles.ts";
import { makerGameCount } from "../../../features/games/games.ts";
import { historyOpen, studiosOpen, teamView } from "../../../features/studios/studios.ts";
import { maker } from "../studio.server.ts";
import { keepAs } from "../page/editor.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root, person, studio } = event.locals;
  if (!historyOpen(root)) error(404);
  const { userId, name } = maker(event, "private, no-store");
  const [games, keys, github, view] = await Promise.all([makerGameCount(userId), accountsOf(root).helperKeysOf(person!.userId, userId), githubSendOf(userId), studio && teamView(person!.userId, studio.id)]);
  return { menu: false, keep: keepAs(event), name, games, keys: keys.length, github: !!github, history: studio?.role !== "numbers",
    team: view ? { id: view.id, names: view.people.map(one => one.name).join(", "), people: view.people.length, asked: view.asked.length } : null,
    start: !studio && studiosOpen(root) && (person!.ageBand === "adult" || !!person!.teams?.length) };
};
