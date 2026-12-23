import { error, redirect } from "@sveltejs/kit";
import { makerPage } from "../../../features/profiles/profiles.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, parent, setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  const { languages } = await parent();
  const profile = await makerPage(params.bare, null, undefined, undefined, languages);
  if (!profile) error(404);
  redirect(308, "/@" + profile.handle);
};
