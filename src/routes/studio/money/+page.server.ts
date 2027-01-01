import { error } from "@sveltejs/kit";
import { gate } from "../../../features/creators/creators.ts";
import { poolsOnMoney } from "../../../features/money/store/creator-pool.ts";
import { fansOf, fansOpen, moneyOn, moneyPage, sharesOpen, tellChanged } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";
import { shown } from "./reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root } = event.locals,
    on = moneyOn(root),
    open = sharesOpen(root),
    brings = fansOpen(root);
  // Shares can be asked for, and fans brought, before anyone can be paid. So it is there for those too.
  const pool = gate(root, "pool");
  if (!on && !open && !brings && !pool) error(404);
  const { userId } = maker(event, "private, no-store");
  event.depends("studio:money");
  const read = async () => {
    const pools = pool ? await poolsOnMoney(userId) : null;
    const [page, fans] = await Promise.all([
      moneyPage(userId, { on, open, invited: !!pools?.asks.length }),
      brings ? fansOf(userId) : null,
    ]);
    tellChanged(page?.missing ?? []);
    return page && { page, fans: page.pay ? fans : null, ...(pools && { pools }) };
  };
  return { menu: "computer", on, open, ...((await shown(read())) ?? { page: null, fans: null, pools: undefined }) };
};
