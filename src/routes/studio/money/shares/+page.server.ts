import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { moneyOn, shareForm, sharesOpen } from "../../../../features/money/money.ts";
import { maker } from "../../../make/studio.server.ts";

export const load: PageServerLoad = async event => {
  // Until the owner's date nobody can ask in production, so there is no such page, whoever comes.
  if (!sharesOpen(event.locals.root)) error(404);
  const { userId } = maker(event, "private, no-store");
  const form = await shareForm(userId);
  if (!form) error(404);
  return { menu: false, form, paid: moneyOn(event.locals.root) };
};
