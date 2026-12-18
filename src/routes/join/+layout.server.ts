import { redirect } from "@sveltejs/kit";
import { safeNext } from "../../features/accounts/accounts.ts";
import { feedOf } from "../../features/feed/feed.ts";
import { gameSlugOfNext, providerOf } from "../../features/membership/membership.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ url, locals, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const { viewer, root } = locals;
  const next = safeNext(url.searchParams.get("next"));
  const member = !!viewer?.isMember;
  if ((url.pathname === "/join/done" && !member) || (url.pathname === "/join/pay" && (!viewer || member)))
    redirect(303, "/join?next=" + encodeURIComponent(next));

  const feed = feedOf(root);
  const slug = gameSlugOfNext(next);
  const age = viewer?.ageBand ?? null;
  const target = member && slug ? await feed.pageForSlug(slug, undefined, null, age) : null;
  const page = target ?? await feed.page(null, undefined, null, age);
  const game = target?.clips[0];
  const clips = page.clips.flatMap(clip => {
    const source = clip.wide ?? clip.upright;
    return source?.files[0] ? [{ label: clip.name, src: source.files[0].url, poster: source.poster }] : [];
  }).slice(0, 3);
  return {
    fullBleed: true, menu: false, next, clips, member, signedOut: !viewer,
    available: providerOf(root).kind === "fake", game: game ? { name: game.name, slug: game.slug } : null,
  };
};
