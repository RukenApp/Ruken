import { fail, redirect } from "@sveltejs/kit";
import { accountsOf, safeNext } from "../../features/accounts/accounts.ts";
import { needsFromHere } from "../../lib/server/from-here.ts";
import type { Actions, PageServerLoad } from "./$types";

/** Where Ruken leads someone who hasn't agreed to the Terms that hold now, before the page they opened. Anyone else goes on to it. */
export const load: PageServerLoad = ({ locals, setHeaders, url }) => {
  if (!locals.needsTerms) redirect(303, safeNext(url.searchParams.get("next")));
  setHeaders({ "cache-control": "private, no-store" });
  return { menu: false, topRow: false };
};

export const actions: Actions = {
  default: async ({ locals, request, url }) => {
    needsFromHere({ request, url });
    if (!locals.person) redirect(303, "/feed");
    try {
      await accountsOf(locals.root).agreeToTerms(locals.person.userId);
    } catch (error) {
      console.error("terms not kept", error instanceof Error ? error.name : typeof error);
      return fail(503, { failed: true });
    }
    redirect(303, safeNext(url.searchParams.get("next")));
  },
};
