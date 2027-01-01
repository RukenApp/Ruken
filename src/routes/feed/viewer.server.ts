import type { Cookies } from "@sveltejs/kit";
import { accountsOf, cookiePolicy } from "../../features/accounts/accounts.ts";
import { isOff } from "../../lib/hidden.ts";
import { playtests } from "../../features/playtest/playtest.ts";
import { type FeedPage, CROWD, earlyButtons, askingOf, readFeedPublic } from "../../features/feed/feed.ts";

// Identity for marks and age limits is independent of permission to personalize.
export async function feedViewer({ root, viewer, consent }: App.Locals) {
  const userId = viewer?.userId ?? null;
  // Without a way to say more or less of something, the feed learns from nobody, and everyone gets the same one.
  if (isOff(root, "taste")) return [CROWD, userId, viewer?.ageBand ?? null] as const;
  const asking = await askingOf(
    readFeedPublic(root.feedPublic, line => console.warn(line)),
    { userId, consented: consent.analytics },
    id => accountsOf(root).learnerOf(id),
  );
  return [asking, userId, viewer?.ageBand ?? null] as const;
}

/** Whose browser a page's files are for. The cookie is read only when a file's address is made. */
export const fileReader = ({ root }: App.Locals, cookies: Cookies) => ({
  auth: root.auth,
  cookie: () => cookies.get(cookiePolicy(root.auth.baseURL).sessionCookieName) || null,
});

export async function withBadges(page: FeedPage | null, { root, viewer }: App.Locals) {
  if (!page) return null;
  // Fan clips are liked and answered by people. A studio's feed is games alone.
  if (viewer?.personId) {
    delete page.posts;
    delete page.postsSeed;
  }
  const clips = [...page.clips, ...(page.posts ?? [])];
  const ids = clips.flatMap(clip => (clip.gameId ? [clip.gameId] : []));
  const soon = clips.flatMap(clip => (clip.soon && clip.gameId ? [clip.gameId] : []));
  const [badges, buttons] = await Promise.all([
    playtests(root).playtestBadgesForViewer(ids, viewer),
    viewer && soon.length ? earlyButtons(soon, viewer) : null,
  ]);
  for (const clip of clips) {
    clip.playtestBadge = !!clip.gameId && badges.has(clip.gameId);
    if (!clip.soon || !clip.gameId) continue;
    const button = buttons?.get(clip.gameId);
    if (viewer?.isStaff || button?.own) clip.earlyPlay = "play";
    else if (button?.testing) clip.earlyPlay = "startPlaytesting";
    else clip.wishlisted = !!button?.wishlisted;
  }
  return page;
}
