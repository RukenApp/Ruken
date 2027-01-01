import { error } from "@sveltejs/kit";
import { historyOf } from "../../../../features/games/games.ts";
import { historyOpen } from "../../../../features/studios/studios.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { keepAs } from "../../page/editor.server.ts";
import { maker } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root, person, studio } = event.locals;
  if (!historyOpen(root)) error(404);
  const { userId, name } = maker(event, "private, no-store");
  return {
    menu: "computer",
    keep: keepAs(event),
    name,
    team: !!studio,
    as: studio?.id ?? "me",
    now: systemClock.epochMs(),
    list: await historyOf(userId, { personId: person!.userId, edits: studio?.role === "edit" }),
  };
};
