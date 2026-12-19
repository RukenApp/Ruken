import { error } from "@sveltejs/kit";
import { makerPage } from "../../features/profiles/profiles.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  const { languages } = await parent();
  const profile = await makerPage(params.handle.slice(1), locals.viewer, undefined, undefined, languages);
  if (!profile) error(404);
  return { profile, fullBleed: true };
};
