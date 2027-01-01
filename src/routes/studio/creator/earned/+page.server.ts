import { error } from "@sveltejs/kit";
import { gate } from "../../../../features/creators/creators.ts";
import { earnedBy } from "../../../../features/money/store/creator-earned.ts";
import { moneyOn } from "../../../../features/money/money.ts";
import { maker } from "../../../make/studio.server.ts";
import { shown } from "../../money/reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/creator/earned")) error(404);
  const { userId } = maker(event, "private, no-store");
  event.depends("studio:earned");
  const on = moneyOn(event.locals.root);
  return { menu: "computer", on, page: await shown(earnedBy(userId, on)) };
};
