import { redirect } from "@sveltejs/kit";
import { accountsOf } from "../../features/accounts/accounts.ts";
import { gate } from "../../features/creators/creators.ts";
import { lastPayOf, moneyOn } from "../../features/money/money.ts";
import { appealOnHold } from "../../features/staff/staff.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../lib/server/from-here.ts";

/** A suspended person's one page. The hook sends them here, and anyone else goes to the feed. */
export const load: PageServerLoad = async ({ locals, request, setHeaders }) => {
  const { held, root, consent } = locals;
  if (!held) redirect(303, "/feed");
  setHeaders({ "cache-control": "private, no-store" });
  const [{ date, maker }, look, lastPay] = await Promise.all([
    accountsOf(root).settings(held.userId, consent, root.placeOf(request).country),
    appealOnHold(held.userId),
    lastPayOf(moneyOn(root), held.userId, undefined, undefined, gate(locals.root, "pool")),
  ]);
  return { held: { ...held.held, look }, leaving: { date, maker, lastPay }, menu: false, topRow: false };
};

export const actions: Actions = {
  /** Settings is shut to them, and anyone can delete their account. Settings then shows the wait, and "Keep my account" ends back here. */
  delete: async ({ locals, request, url }) => {
    needsFromHere({ request, url });
    const { held, root } = locals;
    if (!held) redirect(303, "/feed");
    await accountsOf(root).requestDeletion(held.userId, held.sessionId);
    redirect(303, "/settings");
  },
};
