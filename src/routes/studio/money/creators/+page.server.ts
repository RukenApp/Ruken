import { error } from "@sveltejs/kit";
import { gate } from "../../../../features/creators/creators.ts";
import { CLIP_PERCENTS, POOL_PERCENTS } from "../../../../features/money/creator-pool.ts";
import { moneyOn } from "../../../../features/money/money.ts";
import { poolPage } from "../../../../features/money/store/creator-pool.ts";
import { maker } from "../../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/money/creators")) error(404);
  const { userId } = maker(event, "private, no-store");
  const page = await poolPage(userId);
  if (!page) error(404);
  return { menu: "computer", page, paid: moneyOn(event.locals.root), percents: POOL_PERCENTS, splits: CLIP_PERCENTS };
};
