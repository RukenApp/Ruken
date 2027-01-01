import { actionRepository, followedAmong } from "../../features/actions/actions.ts";
import { error } from "@sveltejs/kit";
import { reportsOpen } from "../../features/kit/kit.ts";
import { gate } from "../../features/creators/creators.ts";
import { fileReader } from "../feed/viewer.server.ts";
import { makerPage, type FollowTab } from "../../features/profiles/profiles.ts";
import { peopleOn } from "../../features/studios/studios.ts";
import { readScreen } from "../me/private.server.ts";
import { ownHome, ownLists } from "../own-page.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { locals, params, url, parent, setHeaders, cookies } = event;
  setHeaders({ "cache-control": "private, no-store" });
  const { languages } = await parent();
  const reader = gate(locals.root, "uploads") || gate(locals.root, "streams") ? fileReader(locals, cookies) : undefined;
  const handle = params.handle.slice(1);
  const reading = makerPage(
    handle,
    locals.viewer,
    undefined,
    undefined,
    languages,
    reportsOpen(locals.root),
    reader,
    locals.root.hides,
  );
  // When their own page can't be read, what only they see still shows (/me leads here).
  const mine = locals.viewer?.handle === handle ? locals.viewer : null;
  const profile = await (mine ? readScreen(reading) : reading);
  if (!profile && mine) return { screen: await ownHome(event, mine), you: true };
  if (!profile) error(404);
  if (profile.noindex || profile.privacy === "friends") setHeaders({ "x-robots-tag": "noindex" });
  const maker = locals.viewer && !profile.own && (await actionRepository().maker(profile.handle));
  const following = !!(
    maker &&
    locals.viewer &&
    (await followedAmong(locals.viewer.userId, [maker.userId])).has(maker.userId)
  );
  const team =
    profile.privacy !== "friends" && profile.relation !== "blocked"
      ? await peopleOn(profile.handle, locals.viewer?.userId ?? null)
      : [];
  const list = url.searchParams.get("list");
  const initialList =
    profile.privacy !== "friends" && profile.relation !== "blocked" && (list === "followers" || list === "following")
      ? list
      : null;
  const own = profile.own && locals.viewer ? await ownLists(event, locals.viewer) : undefined;
  return {
    profile,
    own,
    team,
    following,
    initialList: initialList as FollowTab | null,
    viewerHandle: locals.viewer?.handle ?? null,
    fullBleed: true,
    // Their own page is about themselves, whichever studio they work in.
    keep: locals.viewer?.teams?.length ? "?as=me" : "",
  };
};
