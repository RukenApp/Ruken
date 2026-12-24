import { actionRepository, followedAmong } from "../../features/actions/actions.ts";
import { error } from "@sveltejs/kit";
import { reportsOpen } from "../../features/kit/kit.ts";
import { makerPage, type FollowTab } from "../../features/profiles/profiles.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, url, parent, setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  const { languages } = await parent();
  const profile = await makerPage(params.handle.slice(1), locals.viewer, undefined, undefined, languages, reportsOpen(locals.root));
  if (!profile) error(404);
  if (profile.noindex) setHeaders({ "x-robots-tag": "noindex" });
  const maker = locals.viewer && !profile.own && await actionRepository().maker(profile.handle);
  const following = !!(maker && locals.viewer && (await followedAmong(locals.viewer.userId, [maker.userId])).has(maker.userId));
  const list = url.searchParams.get("list");
  const initialList = profile.privacy !== "friends" && profile.relation !== "blocked" &&
    (list === "followers" || list === "following") ? list : null;
  return { profile, following, initialList: initialList as FollowTab | null, viewerHandle: locals.viewer?.handle ?? null, fullBleed: true };
};
