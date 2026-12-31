import { error } from "@sveltejs/kit";
import { pickProfileWords } from "../../../../../lib/words/profiles/index.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ params, parent, route }) => {
  const { profile, languages } = await parent();
  const existing = profile.links.find(link => link.id === params.link);
  if (params.link !== "add" && !existing) error(404);
  const { what, where } = pickProfileWords(languages).pageEditor;
  return { link: existing ?? null, tabName: route.id.endsWith("/where") ? where : what };
};
