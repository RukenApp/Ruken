import { error } from "@sveltejs/kit";
import { systemClock } from "../../../../../lib/clock.ts";
import { threadForMaker } from "../../../../../features/gethelp/gethelp.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { maker } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = maker(event, "private, no-store");
  event.setHeaders({ "x-robots-tag": "noindex" });
  const thread = await threadForMaker(userId, event.params.id);
  if (!thread) error(404);
  const title = pickMakerWords((await event.parent()).languages).inbox.title;
  return { thread, title, now: systemClock.epochMs(), menu: true, backTo: "/make/inbox" };
};
