import { redirect } from "@sveltejs/kit";
import { feedOf } from "../features/feed/feed.ts";
import { wall } from "../features/pages/landing/wall.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  if (locals.viewer) redirect(307, "/feed");
  return {
    topRow: false, menu: false, signedIn: !!locals.viewer,
    posters: await wall(() => feedOf(locals.root).page(null)),
  };
};
