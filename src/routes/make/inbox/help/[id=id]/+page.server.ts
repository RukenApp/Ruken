import { error } from "@sveltejs/kit";
import { systemClock } from "../../../../../lib/clock.ts";
import { threadForMaker } from "../../../../../features/gethelp/gethelp.ts";
import { checksMessages } from "../../../../../features/looks/looks.ts";
import { pickMakerWords } from "../../../../../lib/words/maker/index.ts";
import { keepAs } from "../../../page/editor.server.ts";
import { maker } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = maker(event, "private, no-store");
  event.setHeaders({ "x-robots-tag": "noindex" });
  const [thread, aiChecks] = await Promise.all([
    threadForMaker(userId, event.params.id),
    checksMessages(event.locals.root.looker),
  ]);
  if (!thread) error(404);
  const title = pickMakerWords((await event.parent()).languages).inbox.title;
  return {
    thread,
    aiChecks,
    title,
    now: systemClock.epochMs(),
    menu: true,
    topRow: true,
    keep: keepAs(event),
    backTo: "/make/inbox" + keepAs(event),
  };
};
