import { redirect } from "@sveltejs/kit";
import { accountsOf } from "../../features/accounts/accounts.ts";
import { gate } from "../../features/creators/creators.ts";
import { lastPayOf, moneyOn } from "../../features/money/money.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../lib/server/from-here.ts";

/** The one page of someone under 18 while Ruken is 18+. The hook sends them here, and anyone else goes to the feed. */
export const load: PageServerLoad = async ({ locals, request, setHeaders }) => {
  const { young, root, consent } = locals;
  if (!young) redirect(303, "/feed");
  setHeaders({ "cache-control": "private, no-store" });
  const accounts = accountsOf(root);
  const [{ date, maker }, opens, lastPay] = await Promise.all([
    accounts.settings(young.userId, consent, root.placeOf(request).country),
    accounts.opensOn(young.userId),
    lastPayOf(moneyOn(root), young.userId, undefined, undefined, gate(root, "pool")),
  ]);
  return { opens, leaving: { date, maker, lastPay }, menu: false, topRow: false };
};

export const actions: Actions = {
  /** Settings is shut to them, and anyone can delete their account. Settings then shows the wait, and "Keep my account" ends back here. */
  delete: async ({ locals, request, url }) => {
    needsFromHere({ request, url });
    const { young, root } = locals;
    if (!young) redirect(303, "/feed");
    await accountsOf(root).requestDeletion(young.userId, young.sessionId);
    redirect(303, "/settings");
  },
};
