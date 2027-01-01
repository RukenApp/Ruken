import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { fansOf, fansOpen, moneyOn } from "../../../../features/money/money.ts";
import { maker } from "../../../make/studio.server.ts";

export const load: PageServerLoad = async event => {
  // Until the owner's date no link brings anyone in production, so there is no such page, whoever comes.
  if (!fansOpen(event.locals.root)) error(404);
  const { userId } = maker(event, "private, no-store");
  const fans = await fansOf(userId);
  if (!fans) error(404);
  return { menu: "computer", fans, paid: moneyOn(event.locals.root) };
};
