import { feedViewer } from "../../feed/viewer.server.ts";
import { error } from "@sveltejs/kit";
import { feedOf } from "../../../features/feed/feed.ts";
import type { PageServerLoad } from "./$types";
export const load: PageServerLoad = async ({ locals, params, setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  const first = await feedOf(locals.root).pageForSlug(params.slug, ...await feedViewer(locals));
  if (!first) error(404);
  return { first, fullBleed: true };
};
