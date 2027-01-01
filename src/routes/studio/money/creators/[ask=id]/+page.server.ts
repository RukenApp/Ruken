import { error } from "@sveltejs/kit";
import { gate } from "../../../../../features/creators/creators.ts";
import { moneyOn, moneyOpens } from "../../../../../features/money/money.ts";
import { poolAskPage } from "../../../../../features/money/store/creator-pool.ts";
import { maker } from "../../../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/money/creators/[ask=id]")) error(404);
  const { userId } = maker(event, "private, no-store");
  const page = await poolAskPage(event.params.ask, userId);
  if (!page) error(404);
  return {
    menu: "computer",
    page,
    opens: page.ask.state === "open" || (await moneyOpens(userId)),
    paid: moneyOn(event.locals.root),
  };
};
