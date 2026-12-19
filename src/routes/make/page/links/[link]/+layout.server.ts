import { error } from "@sveltejs/kit";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ params, parent }) => {
  const { profile } = await parent();
  const existing = profile.links.find(link => link.id === params.link);
  if (params.link !== "add" && !existing) error(404);
  return { link: existing ?? null };
};
