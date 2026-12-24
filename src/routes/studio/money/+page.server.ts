import { error } from "@sveltejs/kit";
import { moneyOn, moneyPage, sharesOpen } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";
import { shown } from "./reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root } = event.locals, on = moneyOn(root), open = sharesOpen(root);
  // Shares can be asked for before anyone can be paid, so it is there for that too.
  if (!on && !open) error(404);
  const { userId } = maker(event, "private, no-store");
  event.depends("studio:money");
  return { menu: false, on, open, page: await shown(moneyPage(userId, { on, open })) };
};
