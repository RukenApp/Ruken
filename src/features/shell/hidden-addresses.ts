import type { Hidden } from "../../lib/hidden.ts";

// The addresses of each feature Ruken keeps out of sight (src/lib/hidden.ts). A page leads to the nearest one that is there, since someone may
// have kept a link to it. Everything else answers 404, and the command line's say in words that the feature is off.

type Params = Readonly<Record<string, string | undefined>>;
/** Where a page leads, or null for an address that is no page. */
type To = ((params: Params) => string) | null;
interface Door {
  /** A route's id. Every address under it counts too. */
  at: string;
  to: To;
  /** Only where one of its parameters is one of these. */
  only?: readonly [name: string, ...values: string[]];
}

const pages = (to: (params: Params) => string, ...at: string[]): Door[] => at.map(one => ({ at: one, to })),
  calls = (...at: string[]): Door[] => at.map(one => ({ at: one, to: null })),
  only = (door: string, to: To, ...what: [string, ...string[]]): Door => ({ at: door, to, only: what });

const game = ({ slug }: Params) => "/g/" + slug,
  studioGame = ({ game: slug }: Params) => "/make/" + slug,
  settings = () => "/settings",
  you = () => "/me",
  feed = () => "/feed";

export const ADDRESSES: Readonly<Record<Hidden, readonly Door[]>> = {
  help: [
    ...pages(() => "/inbox", "/inbox/help"),
    ...pages(() => "/make/inbox", "/make/inbox/help"),
    ...calls(
      "/api/games/[slug]/help",
      "/api/help",
      "/api/make/[game]/help",
      "/api/v1/games/[game]/help",
      "/api/v1/player/games/[slug]/help",
      "/api/v1/player/help",
    ),
  ],
  talks: [
    ...pages(game, "/g/[slug]/talks"),
    ...pages(studioGame, "/make/[game]/talks"),
    ...calls(
      "/api/games/[slug]/talks",
      "/api/talks",
      "/api/replies",
      "/api/make/[game]/talks",
      "/api/v1/games/[game]/talks",
      "/api/v1/player/games/[slug]/talks",
      "/api/v1/player/talks",
      "/api/v1/player/replies",
    ),
  ],
  reviews: [
    ...pages(game, "/g/[slug]/reviews"),
    ...pages(studioGame, "/make/[game]/reviews"),
    ...calls(
      "/api/games/[slug]/review",
      "/api/games/[slug]/reviews",
      "/api/reviews",
      "/api/make/[game]/reviews",
      "/api/v1/games/[game]/reviews",
      "/api/v1/player/games/[slug]/review",
      "/api/v1/player/games/[slug]/reviews",
      "/api/v1/player/reviews",
    ),
  ],
  friends: [
    ...pages(feed, "/feed/followed", "/feed/your-turn"),
    only("/(public)/news/[story=story]", () => "/news", "story", "friends"),
    only("/settings/[section]", settings, "section", "friends"),
    only("/me/[collection]", you, "collection", "sent"),
    only("/api/v1/player/library/[collection]", null, "collection", "sent"),
    ...calls(
      "/api/friends",
      "/api/sends",
      "/api/people/friends-see",
      "/api/your-turn",
      "/api/pages/[handle]/follows",
      "/api/v1/player/friends",
      "/api/v1/player/sends",
      "/api/v1/player/settings/friends-see",
    ),
  ],
  reposts: [
    only("/me/[collection]", you, "collection", "reposts"),
    only("/api/v1/player/library/[collection]", null, "collection", "reposts"),
    only("/api/games/[slug]/marks/[kind]", null, "kind", "repost"),
    only("/api/v1/player/games/[slug]/marks/[kind]", null, "kind", "repost"),
  ],
  taste: [
    ...pages(you, "/me/feed"),
    only("/settings/[section]", settings, "section", "feed"),
    ...calls(
      "/api/games/[slug]/taste",
      "/api/taste",
      "/api/me/feed",
      "/api/v1/player/taste",
      "/api/v1/player/settings/learning",
    ),
  ],
  // The room itself stays: a maker changes theirs there, and a player can take away the photo they have.
  pictures: [],
  early: [
    ...pages(studioGame, "/make/[game]/playtesters"),
    only("/(public)/help/[article=article]", () => "/help", "article", "not-out-yet", "try-it-early"),
    ...calls(
      "/api/games/[slug]/wishlist",
      "/api/playtest",
      "/api/make/[game]/playtesters",
      "/api/v1/games/[game]/playtesters",
      "/api/v1/player/games/[slug]/playtest",
      "/api/v1/player/games/[slug]/wishlist",
    ),
  ],
  store: [
    ...pages(() => "/for-makers", "/(public)/how-makers-are-paid"),
    only("/(public)/help/[article=article]", () => "/help", "article", "what-does-ruken-cost"),
    only("/(public)/help/topic/[topic=topic]", () => "/help", "topic", "buying"),
    ...pages(game, "/g/[slug]/store", "/g/[slug]/achievements"),
    ...pages(studioGame, "/make/[game]/store", "/make/[game]/achievements"),
    ...pages(you, "/me/owned"),
    only("/settings/[section]", settings, "section", "membership"),
    only("/api/v1/player/library/[collection]", null, "collection", "bought"),
    ...calls(
      "/api/extras",
      "/api/membership",
      "/api/games/[slug]/extras",
      "/api/make/[game]/extras",
      "/api/make/[game]/achievements",
      "/api/v1/games/[game]/extras",
      "/api/v1/games/[game]/achievements",
      "/api/v1/player/membership",
    ),
  ],
  apps: pages(() => "/", "/(public)/apps"),
  unreal: [only("/(public)/help/[article=article]", () => "/help/get-your-game-on-ruken", "article", "unreal")],
  phone: [
    only("/settings/[section]", settings, "section", "texts"),
    only("/settings/[section]", () => "/settings/email", "section", "phone"),
    only("/(public)/help/[article=article]", () => "/help/anemail", "article", "anewnum"),
    ...calls("/api/texts"),
  ],
  adults: calls("/api/accounts/age-check"),
  waiting: calls("/api/accounts/country-waitlist"),
};

/** The feature an address belongs to while it is off, and where its page leads. */
export function hiddenAt(hides: ReadonlySet<Hidden>, route: string | null, params: Params) {
  if (route === null) return null;
  for (const what of hides) {
    const door = ADDRESSES[what].find(
      ({ at, only: just }) =>
        (route === at || route.startsWith(at + "/")) && (!just || just.slice(1).includes(params[just[0]] ?? "")),
    );
    if (door) return { what, to: door.to?.(params) ?? null };
  }
  return null;
}

const FEATURE: Readonly<Record<Hidden, string>> = {
  help: "Messages between players and makers are",
  talks: "Talks are",
  reviews: "Reviews are",
  friends: "Friends are",
  reposts: "Reposts are",
  taste: "More or less like this is",
  pictures: "Photos on players' pages are",
  early: "Playtests, wishlists and release dates are",
  store: "Memberships, extras and achievements are",
  apps: "The apps are",
  unreal: "Unreal 5 games are",
  phone: "Texts are",
  adults: "Games made for adults are",
  waiting: "Messages about new countries are",
};
/** What the command line says about something that is off. */
export const offLine = (what: Hidden) => FEATURE[what] + " off on Ruken for now.";
