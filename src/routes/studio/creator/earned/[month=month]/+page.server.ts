import { error } from "@sveltejs/kit";
import { gate } from "../../../../../features/creators/creators.ts";
import { earnedMonth } from "../../../../../features/money/store/creator-earned.ts";
import { moneyOn, toMonth } from "../../../../../features/money/money.ts";
import { maker } from "../../../../make/studio.server.ts";
import { shown } from "../../../money/reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/creator/earned/[month=month]")) error(404);
  const { userId } = maker(event, "private, no-store");
  event.depends("studio:earned");
  return {
    menu: "computer",
    page: await shown(earnedMonth(userId, toMonth(event.params.month), moneyOn(event.locals.root))),
  };
};
