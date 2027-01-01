import { error } from "@sveltejs/kit";
import { gate } from "../../../../../features/creators/creators.ts";
import { poolBeforeShares } from "../../../../../features/money/store/creator-pool.ts";
import type { PageServerLoad } from "./$types";
import { isShareAsk, moneyOn, monthOf, shareAskFor, sharesOpen } from "../../../../../features/money/money.ts";
import { systemClock } from "../../../../../lib/clock.ts";
import { maker } from "../../../../make/studio.server.ts";

export const load: PageServerLoad = async event => {
  const { locals, params } = event;
  // While nobody has asked there is no such page, for someone who is signed out too.
  if (!locals.viewer && !(await isShareAsk(params.ask))) error(404);
  const { userId } = maker(event, "private, no-store");
  const ask = await shareAskFor(params.ask, userId);
  if (!ask) error(404);
  const pool = gate(locals.root, "pool") && ask.state === "open" ? await poolBeforeShares(ask.id, ask.from) : null;
  return {
    menu: "computer",
    ask,
    ...(pool !== null && { pool }),
    begun: ask.from <= monthOf(systemClock.epochMs()),
    paid: moneyOn(locals.root),
    open: sharesOpen(locals.root),
  };
};
