import { actionRepository, followedAmong } from "../../features/actions/actions.ts";
import { error } from "@sveltejs/kit";
import { makerPage } from "../../features/profiles/profiles.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  const { languages } = await parent();
  const profile = await makerPage(params.handle.slice(1), locals.viewer, undefined, undefined, languages);
  if (!profile) error(404);
  if (profile.noindex) setHeaders({ "x-robots-tag": "noindex" });
  const maker = locals.viewer && !profile.own && await actionRepository().maker(profile.handle);
  const following = !!(maker && locals.viewer && (await followedAmong(locals.viewer.userId, [maker.userId])).has(maker.userId));
  return { profile, following, fullBleed: true };
};
