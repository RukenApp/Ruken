import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { appealOnHold } from "../../features/staff/staff.ts";

/** A suspended person's one page. The hook sends them here, and anyone else goes to the feed. */
export const load: PageServerLoad = async ({ locals, setHeaders }) => {
  if (!locals.held) redirect(303, "/feed");
  setHeaders({ "cache-control": "private, no-store" });
  return { held: { ...locals.held.held, look: await appealOnHold(locals.held.userId) }, menu: false, topRow: false };
};
