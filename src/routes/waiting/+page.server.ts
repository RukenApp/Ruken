import { redirect } from "@sveltejs/kit";
import { accountsOf } from "../../features/accounts/accounts.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../lib/server/from-here.ts";

/** The one page of someone who joined without an invite and isn't let in yet. They look around the rest as a visitor does. */
export const load: PageServerLoad = async ({ locals, request, setHeaders }) => {
  const { waiting, root, consent } = locals;
  if (!waiting) redirect(303, "/feed");
  setHeaders({ "cache-control": "private, no-store" });
  const { date, email } = await accountsOf(root).settings(waiting.userId, consent, root.placeOf(request).country);
  return { name: waiting.handle ? waiting.name : null, byEmail: !!email, date, menu: false, topRow: false };
};

export const actions: Actions = {
  /** Settings is shut to them, and anyone can delete their account. Settings then shows the wait, and "Keep my account" ends back here. */
  delete: async ({ locals, request, url }) => {
    needsFromHere({ request, url });
    const { waiting, root } = locals;
    if (!waiting) redirect(303, "/feed");
    await accountsOf(root).requestDeletion(waiting.userId, waiting.sessionId);
    redirect(303, "/settings");
  },
};
