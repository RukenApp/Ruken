import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { cleanLinkUrl, siteNameOf } from "./links.ts";
import { bannerUrl } from "./banner.ts";
import { sectionOrder } from "./sections.ts";
import { isPhotoKey } from "./photo.ts";
import { socialSiteOf } from "./social.ts";
import { pageLook } from "./themes.ts";
import { profileRepository } from "./repository.ts";
import type { MakerPage, PersonTab, Visitor } from "./ports.ts";

type Audience = NonNullable<Awaited<ReturnType<ReturnType<typeof profileRepository>["audience"]>>>;

function access(page: Audience, viewer: Visitor, clock: Clock) {
  const own = page.userId === viewer?.userId;
  const adult = isAdultOn(page.user.adultOn, clock);
  const friend = !!viewer && page.user.status === "active" && !!page.user.followers.length && !!page.user.follows.length;
  const relation = own ? "self" : friend ? "friend" : "none";
  const privacy = !page.listed ? "hidden" : !adult && !own && !friend ? "friends" : "open";
  return { own, adult, relation, privacy } as const;
}

export async function personItems(handle: string, viewer: Visitor, tab: PersonTab, offset: number,
  clock: Clock = systemClock, rows = profileRepository(clock)) {
  const page = await rows.audience(handle, viewer);
  if (!page || access(page, viewer, clock).privacy === "friends") return null;
  const limits = await rows.relationTo(viewer?.userId ?? null, page.userId);
  if (limits.blocked || limits.blockedMe) return null;
  return rows.items(page.userId, viewer, tab, offset);
}

export async function makerPage(handle: string, viewer: Visitor, clock: Clock = systemClock,
  rows = profileRepository(clock), languages: readonly string[] = []): Promise<MakerPage | null> {
  const page = await rows.page(handle, viewer);
  if (!page) return null;
  const { blockedMe, blocked, muted, restricted } = await rows.relationTo(viewer?.userId ?? null, page.userId);
  if (blockedMe) return null;
  const { own, adult, relation: base, privacy } = access(page, viewer, clock);
  const { followers, follows, games: live, playerReviews } = page.user._count;
  const counts = { followers, following: follows, reviews: playerReviews };
  const relation = blocked ? "blocked" : muted ? "muted" : base;
  const top: MakerPage = { state: "ready", own, relation, privacy, counts, noindex: !live, signedIn: !!viewer,
    handle, name: page.name, look: pageLook(page.themeId), kinds: live ? ["member", "maker"] : ["member"],
    restricted, sections: [], details: null, games: [] };
  if (blocked) return top;
  const extra = await rows.extras(page.id);
  const order = sectionOrder(extra.sections, !!live);
  const activity = viewer && (own || relation === "friend") && order.includes("activity")
    ? await rows.activity(page.userId, viewer) : [];
  const sections = activity.length ? order : order.filter(section => section !== "activity");
  const games = sections.includes("games") ? await rows.tiles(page.userId, viewer) : [];
  if (!own && privacy === "open" && !(await rows.visit(page.id)).count) return null;
  const details: MakerPage["details"] = own || adult ? {
    banner: bannerUrl(extra.bannerKey),
    photo: page.photoKey && isPhotoKey(page.photoKey) ? "/media/" + page.photoKey : null,
    oneLine: page.oneLine, links: [], social: [],
  } : null;
  const { sites } = pickProfileWords(languages).makerPage;
  if (details && sections.includes("links")) for (const { id, title, kind, url } of page.links) {
    if (kind === "social") {
      const site = socialSiteOf(url);
      if (site) details.social.push({ id, title, site });
    } else details.links.push({ id, title, gameOn: kind === "game_elsewhere" ? siteNameOf(url, sites) : null });
  }
  return { ...top, sections, details, games, ...activity.length ? { activity } : {} };
}

export async function outgoing(id: string, viewer: Visitor, clock: Clock = systemClock, rows = profileRepository(clock)) {
  const link = await rows.link(id, viewer);
  if (!link || (viewer?.userId !== link.page.userId && !isAdultOn(link.page.user.adultOn, clock))) return null;
  const limits = await rows.relationTo(viewer?.userId ?? null, link.page.userId);
  if (limits.blockedMe || limits.blocked) return null;
  const url = cleanLinkUrl(link.url);
  if (!url) return null;
  if (viewer?.userId !== link.page.userId && !(await rows.tap(id, link.url)).count) return null;
  return url;
}
