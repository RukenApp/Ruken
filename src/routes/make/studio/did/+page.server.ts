import { error } from "@sveltejs/kit";
import { didBy } from "../../../../features/studio/studio.ts";
import { usingOpen } from "../../../../features/studios/studios.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { keepAs } from "../../page/editor.server.ts";
import { maker } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

/** What a studio's team did. Someone's own games have no team, and so no such page. */
export const load: PageServerLoad = async event => {
  const { root, person, studio } = event.locals;
  const { name } = maker(event, "private, no-store");
  if (!usingOpen(root) || !studio) error(404);
  return {
    menu: "computer",
    keep: keepAs(event),
    name,
    as: studio.id,
    now: systemClock.epochMs(),
    list: await didBy(studio.id, person!.userId),
  };
};
