import { pickProfileWords } from "../../lib/words/profiles/index.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import type { Hidden } from "../../lib/hidden.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import {
  creatorStudio,
  fileAddress,
  gate,
  myChannels,
  postsOfPerson,
  streamsHidden,
  streamsOf,
  watchedOf,
  type PostCard,
} from "../creators/creators.ts";
import { apartOf, askersOf } from "../people/people.ts";
import { cleanLinkUrl, siteNameOf } from "./links.ts";
import { bannerUrl } from "./banner.ts";
import { ownPictures } from "./checks.ts";
import { sectionOrder } from "./sections.ts";
import { isPhotoKey, photoUrl } from "./photo.ts";
import { socialSiteOf } from "./social.ts";
import { pageLook } from "./themes.ts";
import { profileRepository } from "./repository.ts";
import type {
  FanClips,
  ProfileChannel,
  FollowCursor,
  FollowPage,
  FollowTab,
  MakerPage,
  PersonTab,
  Visitor,
} from "./ports.ts";

/** Whether they change their own page: themselves, or an Owner of the studio they use. */
const mayEdit = (viewer: Visitor) => !viewer?.personId || viewer.personRole === "owner";

/** Who blocked or muted whom. Someone who uses a studio brings their own: a block of either holds, and what they muted or blocked is theirs. */
async function limitsOf(rows: Rows, viewer: Visitor, own: boolean, otherId: string) {
  const mine = await rows.relationTo(viewer && (own ? viewer.userId : (viewer.personId ?? viewer.userId)), otherId);
  if (own || !viewer?.personId || mine.blockedMe) return mine;
  const { blockedMe, blocked } = await rows.relationTo(viewer.userId, otherId);
  return { ...mine, blockedMe: blockedMe || blocked };
}

type Audience = NonNullable<Awaited<ReturnType<ReturnType<typeof profileRepository>["audience"]>>>;

function access(page: Audience, viewer: Visitor, clock: Clock) {
  const own = page.userId === viewer?.userId;
  const adult = isAdultOn(page.user.adultOn, clock);
  // A studio has no friends, also when it follows back.
  const friend =
    !!viewer &&
    !viewer.personId &&
    page.user.status === "active" &&
    !!page.user.followers.length &&
    !!page.user.follows.length;
  const relation = own ? "self" : friend ? "friend" : "none";
  const privacy = !page.listed ? "hidden" : !adult && !own && !friend ? "friends" : "open";
  return { own, adult, relation, privacy } as const;
}

/** Whose page this is, when this visitor may see what is on it. It counts no visit. */
export async function openPageOf(
  handle: string,
  viewer: Visitor,
  clock: Clock = systemClock,
  rows = profileRepository(clock),
): Promise<string | null> {
  const page = await rows.audience(handle, viewer);
  if (!page || access(page, viewer, clock).privacy === "friends") return null;
  const limits = await limitsOf(rows, viewer, page.userId === viewer?.userId, page.userId);
  return limits.blocked || limits.blockedMe ? null : page.userId;
}

/** The game at the top of someone's own page, for the preview of it. */
export async function topGameOf(viewer: NonNullable<Visitor>, rows = profileRepository()) {
  const [first] = await rows.tiles(viewer.userId, viewer);
  return first ?? null;
}

export async function personItems(
  handle: string,
  viewer: Visitor,
  tab: PersonTab,
  offset: number,
  clock: Clock = systemClock,
  rows = profileRepository(clock),
) {
  const userId = await openPageOf(handle, viewer, clock, rows);
  return userId === null ? null : rows.items(userId, viewer, tab, offset);
}

type Reader = Pick<AppRoot, "auth"> & { cookie(): string | null };

async function channelsFor(reader: Reader, userId: string, cards: PostCard[], clock: Clock): Promise<ProfileChannel[]> {
  const linked = await myChannels(userId);
  if ((!linked.twitch && !linked.kick) || (await streamsHidden(userId))) return [];
  const channels: ProfileChannel[] = [];
  for (const place of ["twitch", "kick"] as const) {
    const channel = linked[place];
    if (!channel || channel.gone) continue;
    const service = streamsOf(reader, place, clock);
    if (service.name === "off") continue;
    const href = service.pages(channel.name, new URL(reader.auth.baseURL).hostname).channel.href;
    const card = cards.find(
      ({ seen, about }) =>
        seen.state === "live" &&
        !seen.hidden &&
        "place" in about &&
        about.place === place &&
        about.channel === channel.name,
    );
    channels.push({
      place,
      name: channel.name,
      href,
      live: card ? { post: card.seen.post, game: card.game.name } : null,
    });
  }
  return channels.sort((a, b) => Number(!!b.live) - Number(!!a.live));
}

/** The page has already checked friendship and blocks. Only a creator gets studio states, never the reason or their private numbers. */
async function clipsFor(
  reader: Reader,
  userId: string,
  viewer: Visitor,
  friend: boolean,
  clock: Clock,
  cards: PostCard[],
): Promise<FanClips | null> {
  if (viewer?.userId === userId) {
    const studio = await creatorStudio(reader, viewer, reader.cookie(), clock);
    if (!studio?.clips?.some(clip => clip.state !== "draft")) return null;
    return {
      own: true,
      canPost: !studio.tooYoung,
      clips: studio.clips.map(({ id, game, state, poster }) => ({
        id,
        name: game.name,
        state,
        poster,
      })),
    };
  }
  const visible = cards.flatMap(({ seen, game }) =>
    seen.kind === "clip" && seen.as === "anyone" && seen.files === "signed" && (!seen.nicknameOnly || friend)
      ? [{ seen, name: game.name }]
      : [],
  );
  if (!visible.length) return null;
  const watched = await watchedOf(visible.map(card => card.seen)),
    cookie = reader.cookie();
  return {
    own: false,
    canPost: false,
    clips: visible.map(({ seen, name }) => ({
      id: seen.post,
      name,
      state: null,
      poster: fileAddress(reader, seen, "poster.jpg", cookie, clock),
      watched: watched.get(seen.post) ?? 0,
    })),
  };
}

/** `earns` is whether an achievement can be earned here. Without it "Just earned" says nothing, even to the person themselves. */
export async function makerPage(
  handle: string,
  viewer: Visitor,
  clock: Clock = systemClock,
  rows = profileRepository(clock),
  languages: readonly string[] = [],
  earns = false,
  reader?: Reader,
  hides: ReadonlySet<Hidden> = new Set(),
): Promise<MakerPage | null> {
  const page = await rows.page(handle, viewer);
  if (!page) return null;
  const { own, adult, relation: base, privacy } = access(page, viewer, clock);
  const { blockedMe, blocked, muted, restricted } = await limitsOf(rows, viewer, own, page.userId);
  if (blockedMe) return null;
  const edits = own && mayEdit(viewer);
  const { followers, follows, games: live, playerReviews } = page.user._count;
  const counts = { followers, following: follows, reviews: playerReviews };
  const relation = blocked ? "blocked" : muted ? "muted" : base,
    friend = relation === "friend";
  const top: MakerPage = {
    state: "ready",
    own,
    edits,
    relation,
    privacy,
    counts,
    noindex: !live,
    signedIn: !!viewer,
    handle,
    name: page.name,
    look: pageLook(page.themeId),
    kinds: live ? ["member", "maker"] : ["member"],
    restricted,
    sections: [],
    details: null,
    games: [],
  };
  if (blocked) return top;
  const takenDown = edits && !page.listed ? await rows.takenDown(page.userId) : null;
  const extra = await rows.extras(page.id);
  const order = sectionOrder(extra.sections, !!live, hides);
  const activity = await activityOf(rows, page.userId, viewer && (own || friend) ? viewer : null, order, earns);
  const sections = activity.length ? order : order.filter(section => section !== "activity");
  const games = sections.includes("games") ? await rows.tiles(page.userId, viewer) : [];
  if (!own && privacy === "open" && !(await rows.visit(page.id))) return null;
  const details =
    own || adult ? await detailsOf(page, edits, extra.bannerKey, sections.includes("links"), rows, languages) : null;
  const result = {
    ...top,
    sections,
    details,
    games,
    ...(activity.length ? { activity } : {}),
    ...(takenDown ? { takenDown } : {}),
  };
  if (!reader || privacy === "friends" || muted) return result;
  return {
    ...result,
    ...(await postsOf(reader, page.userId, viewer, { own, adult, friend }, clock)),
  };
}

const activityOf = (
  rows: Rows,
  userId: string,
  /** Whoever may see it. */ viewer: Visitor | null,
  order: readonly string[],
  earns: boolean,
) => (viewer && order.includes("activity") ? rows.activity(userId, viewer, earns) : Promise.resolve([]));

type Rows = ReturnType<typeof profileRepository>;
type Page = NonNullable<Awaited<ReturnType<Rows["page"]>>>;

/** The pictures, the line and the links. A picture or a link that isn't up is named to its owner only. */
async function detailsOf(
  page: Page,
  own: boolean,
  bannerKey: string | null,
  showsLinks: boolean,
  rows: Rows,
  languages: readonly string[],
): Promise<NonNullable<MakerPage["details"]>> {
  const up = { photo: photoUrl(page.photoKey), banner: bannerUrl(bannerKey) };
  const details: NonNullable<MakerPage["details"]> = {
    ...(own ? ownPictures(up, await rows.newPictures(page.userId)) : up),
    oneLine: page.oneLine,
    links: [],
    social: [],
  };
  const { sites } = pickProfileWords(languages).makerPage,
    links = showsLinks ? page.links : [];
  // Read after the links, so an address that changed in between has its check here.
  const held = await rows.heldLinks(links.map(link => link.id));
  for (const { id, title, kind, url } of links) {
    const check = held.get(id);
    if (check) {
      if (own) details.links.push({ id, title, gameOn: null, check });
    } else if (kind === "social") {
      const site = socialSiteOf(url);
      if (site) details.social.push({ id, title, site });
    } else details.links.push({ id, title, gameOn: kind === "game_elsewhere" ? siteNameOf(url, sites) : null });
  }
  return details;
}

/** What someone puts up as a creator: their clips, and where they stream. */
async function postsOf(
  reader: Reader,
  personId: string,
  viewer: Visitor,
  { own, adult, friend }: { own: boolean; adult: boolean; friend: boolean },
  clock: Clock,
): Promise<Pick<MakerPage, "fanClips" | "channels">> {
  const streams = adult && gate(reader, "streams", undefined, undefined, clock),
    uploads = gate(reader, "uploads", undefined, undefined, clock);
  const asker = viewer && { ...viewer, apart: await apartOf(askersOf(viewer)) };
  const cards = streams || (uploads && !own) ? await postsOfPerson(reader, asker, personId, clock) : [];
  const [fanClips, channels] = await Promise.all([
    uploads && clipsFor(reader, personId, viewer, friend, clock, cards),
    streams ? channelsFor(reader, personId, cards, clock) : [],
  ]);
  return { ...(fanClips ? { fanClips } : {}), ...(channels.length ? { channels } : {}) };
}

export async function outgoing(
  id: string,
  viewer: Visitor,
  clock: Clock = systemClock,
  rows = profileRepository(clock),
) {
  const link = await rows.link(id, viewer);
  if (!link || (viewer?.userId !== link.page.userId && !isAdultOn(link.page.user.adultOn, clock))) return null;
  // Asked after the address was read. One that isn't up opens for nobody, its owner included.
  if ((await rows.heldLinks([id])).size) return null;
  const limits = await limitsOf(rows, viewer, link.page.userId === viewer?.userId, link.page.userId);
  if (limits.blockedMe || limits.blocked) return null;
  const url = cleanLinkUrl(link.url);
  if (!url) return null;
  if (viewer?.userId !== link.page.userId && !(await rows.tap(id, link.url))) return null;
  return url;
}

function encode({ followedAt, otherId }: FollowCursor) {
  return btoa(followedAt.toISOString() + "/" + otherId)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function followCursor(cursor: string) {
  if (!/^[a-zA-Z0-9_-]{1,256}$/.test(cursor)) return null;
  try {
    const [date, otherId] = atob(cursor.replaceAll("-", "+").replaceAll("_", "/")).split("/");
    if (!date || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(date) || date.startsWith("0000")) return null;
    if (!otherId || !/^[a-zA-Z0-9_-]+$/.test(otherId)) return null;
    const row = { followedAt: new Date(date), otherId };
    return encode(row) === cursor ? row : null;
  } catch {
    return null;
  }
}

// Same folding as feed search, without depending on the feed.
export function plainWords(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export async function followsPage(
  handle: string,
  viewer: Visitor,
  tab: FollowTab,
  q = "",
  after: FollowCursor | null = null,
  clock: Clock = systemClock,
  rows = profileRepository(clock),
): Promise<FollowPage | null> {
  const page = await rows.audience(handle, viewer);
  if (!page || page.user.status !== "active" || access(page, viewer, clock).privacy === "friends") return null;
  const limits = await limitsOf(rows, viewer, page.userId === viewer?.userId, page.userId);
  if (limits.blocked || limits.blockedMe) return null;
  const list = await rows.follows(page.userId, viewer, tab, plainWords(q), after);
  const people = list.slice(0, 20).map(({ name, handle, photoKey, adultOn, following }) => ({
    name,
    handle,
    following,
    photo: photoKey && isPhotoKey(photoKey) && isAdultOn(adultOn, clock) ? "/media/" + photoKey : null,
  }));
  return { people, next: list.length > 20 ? encode(list[19]!) : null };
}
