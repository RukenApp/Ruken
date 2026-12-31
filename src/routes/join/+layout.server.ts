import { error, redirect } from "@sveltejs/kit";
import { safeNext } from "../../features/accounts/accounts.ts";
import { gate } from "../../features/creators/creators.ts";
import { feedOf } from "../../features/feed/feed.ts";
import { deeperOpen, gamePage } from "../../features/games/games.ts";
import { gameSlugOfNext, isBuying, playOfNext } from "../../features/membership/membership.ts";
import { fansOpen } from "../../features/money/money.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ url, route, locals, setHeaders }) => {
  const { viewer, root } = locals;
  // Said before the feed is read for a page that isn't there.
  if (route.id?.startsWith("/join/[") && !fansOpen(root)) error(404);
  setHeaders({ "cache-control": "private, no-store", "x-robots-tag": "noindex" });
  const next = safeNext(url.searchParams.get("next"));
  const member = !!viewer?.isMember;
  if ((url.pathname === "/join/done" && !member) || route.id === "/join/pay")
    redirect(303, "/join?next=" + encodeURIComponent(next));
  if (member && isBuying(next)) redirect(303, next);

  const feed = feedOf(root);
  const slug = gameSlugOfNext(next);
  const age = viewer?.ageBand ?? null;
  const target = member && slug ? await feed.pageForSlug(slug, undefined, null, age) : null;
  const page = target ?? (await feed.page(null, undefined, null, age));
  // What brought them goes along to the game, once that is kept at all. The version they picked always does.
  const kept = { from: gate(root, "brings"), by: deeperOpen(root) },
    back = playOfNext(next, kept);
  const play = kept.from || kept.by || back?.includes("?version=") ? back : null;
  // The feed has no game for over 18. Whoever came to join from its play page still goes back there, by its name.
  const asked = !target && member && slug && play ? await gamePage(slug, viewer) : null;
  const game = target?.clips[0] ?? (asked?.state === "ready" ? { name: asked.name, slug: slug! } : null);
  const clips = page.clips
    .flatMap(clip => {
      const source = clip.wide ?? clip.upright;
      return source?.files[0] ? [{ label: clip.name, src: source.files[0].url, poster: source.poster }] : [];
    })
    .slice(0, 3);
  return {
    fullBleed: true,
    menu: false,
    next,
    clips,
    member,
    signedOut: !viewer,
    game: game ? { name: game.name, slug: game.slug, ...(play && { href: play }) } : null,
  };
};
