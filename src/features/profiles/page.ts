import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { cleanLinkUrl, siteNameOf } from "./links.ts";
import { isPhotoKey } from "./photo.ts";
import { socialSiteOf } from "./social.ts";
import { pageLook } from "./themes.ts";
import { profileRepository } from "./repository.ts";
import type { MakerPage, Visitor } from "./ports.ts";

export async function makerPage(handle: string, viewer: Visitor, clock: Clock = systemClock,
  rows = profileRepository(clock), languages: readonly string[] = []): Promise<MakerPage | null> {
  const page = await rows.page(handle);
  if (!page) return null;
  const own = page.userId === viewer?.userId;
  const games = await rows.tiles(page.userId, viewer);
  if (!own && !(await rows.visit(page.id)).count) return null;
  const details: MakerPage["details"] = isAdultOn(page.user.adultOn, clock) ? {
    photo: page.photoKey && isPhotoKey(page.photoKey) ? "/media/" + page.photoKey : null,
    oneLine: page.oneLine, links: [], social: [],
  } : null;
  const { sites } = pickProfileWords(languages).makerPage;
  if (details) for (const { id, title, kind, url } of page.links) {
    if (kind === "social") {
      const site = socialSiteOf(url);
      if (site) details.social.push({ id, title, site });
    } else details.links.push({ id, title, gameOn: kind === "game_elsewhere" ? siteNameOf(url, sites) : null });
  }
  return { state: "ready", own, signedIn: !!viewer, handle, name: page.name, details, games, look: pageLook(page.themeId) };
}

export async function outgoing(id: string, viewer: Visitor, clock: Clock = systemClock, rows = profileRepository(clock)) {
  const link = await rows.link(id);
  if (!link || !isAdultOn(link.page.user.adultOn, clock)) return null;
  const url = cleanLinkUrl(link.url);
  if (!url) return null;
  if (viewer?.userId !== link.page.userId && !(await rows.tap(id, link.url)).count) return null;
  return url;
}
