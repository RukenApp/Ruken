import { accountsOf } from "../../features/accounts/accounts.ts";
import { playtests } from "../../features/playtest/playtest.ts";
import { type FeedPage, earlyButtons, askingOf, readFeedPublic } from "../../features/feed/feed.ts";

// Identity for marks and age limits is independent of permission to personalize.
export async function feedViewer({ root, viewer, consent }: App.Locals) {
  const userId = viewer?.userId ?? null;
  const asking = await askingOf(
    readFeedPublic(root.feedPublic, (line) => console.warn(line)),
    { userId, consented: consent.analytics },
    (id) => accountsOf(root).learnerOf(id),
  );
  return [asking, userId, viewer?.ageBand ?? null] as const;
}

export async function withBadges(page: FeedPage | null, { root, viewer }: App.Locals) {
  if (!page) return null;
  const ids = page.clips.flatMap(clip => clip.gameId ? [clip.gameId] : []);
  const soon = page.clips.flatMap(clip => clip.soon && clip.gameId ? [clip.gameId] : []);
  const [badges, buttons] = await Promise.all([
    playtests(root).playtestBadgesForViewer(ids, viewer), viewer && soon.length ? earlyButtons(soon, viewer.userId) : null,
  ]);
  for (const clip of page.clips) {
    clip.playtestBadge = !!clip.gameId && badges.has(clip.gameId);
    if (!clip.soon || !clip.gameId) continue;
    const button = buttons?.get(clip.gameId);
    if (viewer?.isStaff || button?.own) clip.earlyPlay = "play";
    else if (button?.testing) clip.earlyPlay = "startPlaytesting";
    else clip.wishlisted = !!button?.wishlisted;
  }
  return page;
}
