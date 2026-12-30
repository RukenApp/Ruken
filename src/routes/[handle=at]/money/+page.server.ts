import { error } from "@sveltejs/kit";
import { gate } from "../../../features/creators/creators.ts";
import { dealsOf } from "../../../features/money/store/creator-pool.ts";
import type { PageServerLoad } from "./$types";
import { fansOpen, moneyOn, monthOf, publicSplit, rulesFor, sharesOpen } from "../../../features/money/money.ts";
import { openPageOf } from "../../../features/profiles/profiles.ts";
import { systemClock } from "../../../lib/clock.ts";
import { pickMoneyWords } from "../../../lib/words/money/index.ts";

/** Anyone may see how a studio's money is shared, when they may see whose it is. Every no is the same no, and nothing here is an amount. */
export const load: PageServerLoad = async ({ locals, params, parent, setHeaders }) => {
  // It names people beside their shares, so no search engine keeps it.
  setHeaders({ "cache-control": "no-store", "x-robots-tag": "noindex" });
  if (!sharesOpen(locals.root)) error(404);
  const handle = params.handle.slice(1),
    maker = await openPageOf(handle, locals.viewer);
  const split = maker && (await publicSplit(maker, locals.viewer?.userId ?? null));
  if (!split) error(404);
  const month = monthOf(systemClock.epochMs()),
    { extraPercent } = rulesFor(month);
  const pool = maker && gate(locals.root, "pool") ? (await dealsOf([maker]))(maker, month)?.percent : undefined;
  return {
    handle,
    split,
    extraPercent,
    ...(pool && { pool }),
    paid: moneyOn(locals.root),
    fans: fansOpen(locals.root),
    title: pickMoneyWords((await parent()).languages).title,
    backTo: "/@" + handle,
  };
};
