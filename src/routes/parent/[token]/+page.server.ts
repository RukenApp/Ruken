import { accountsOf } from "../../../features/accounts/accounts.ts";
import { readFeedPublic } from "../../../features/feed/feed.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
  setHeaders({ "cache-control": "no-store", "referrer-policy": "same-origin", "x-robots-tag": "noindex" });
  const { learned, teenPersonal } = readFeedPublic(locals.root.feedPublic, console.warn);
  const parents = accountsOf(locals.root).parents(learned && teenPersonal);
  return { details: await parents.details(params.token), menu: false, topRow: false };
};
