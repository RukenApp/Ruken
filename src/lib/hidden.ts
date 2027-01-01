// What Ruken keeps out of sight until it is good enough. Nothing here is deleted: a line set to false brings its feature back, with every row
// people left in it. A preview and the tests show all of it, unless they ask to see Ruken as ruken.io shows it.

/** Each feature that can be switched off, and whether ruken.io has it switched off. */
export const HIDDEN = {
  /** Private messages between a player and a maker. */
  help: true,
  talks: true,
  reviews: true,
  /** The Followed and Your turn feeds, sending a game to a friend, and what friends play. */
  friends: true,
  reposts: true,
  /** More or less like this, and Your feed. */
  taste: true,
  /** A player's own photo and banner. Makers keep theirs. */
  pictures: true,
  /** Playtests, wishlists and games that aren't out yet. */
  early: false,
  /** Memberships, extras, season passes and achievements. */
  store: true,
  apps: true,
  unreal: true,
  /** Signing up with a phone number, and every text. */
  phone: true,
  /** Games made for people 18 and older, and the face check before the first one. A lawyer reads how that asks first. */
  adults: true,
  /** "Tell me when", which keeps an address from a country Ruken isn't open in. */
  waiting: true,
} as const satisfies Record<string, boolean>;
export type Hidden = keyof typeof HIDDEN;
export const HIDDEN_NAMES = Object.keys(HIDDEN) as Hidden[];

/** What is off for a request. `asLive` is ruken.io, or a preview asked to look like it. */
export const hiddenNow = (asLive: boolean): ReadonlySet<Hidden> =>
  new Set(asLive ? HIDDEN_NAMES.filter(name => HIDDEN[name]) : []);

/** The cookie that makes a preview hide what ruken.io hides. ruken.io never reads it. */
export const AS_LIVE_COOKIE = "as_live";

let offForAsker: (what: Hidden) => boolean = () => false;
/** Called once, by the server, which knows whose request it is (src/lib/server/answering.ts). */
export function hiddenBy(how: (what: Hidden) => boolean) {
  offForAsker = how;
}
/** Whether a feature is off for the request being answered, for rules that many features ask and none hands a root. Nothing is off where nobody asked. */
export const offNow = (what: Hidden) => offForAsker(what);

/** Whether a feature is off for a request. One that doesn't say has all of them. */
export const isOff = (root: { hides?: ReadonlySet<Hidden> }, what: Hidden) => root.hides?.has(what) ?? false;
