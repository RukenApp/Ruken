import { socialSiteOf } from "./social.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickProfileWords, type ProfileWords } from "../../lib/words/profiles/index.ts";

// The rules for a link on a maker's page. Pure, so the form, the service and the tests all say the same thing.

/** A page can have this many links. */
export const MAX_LINKS = 30;
export const LINK_TITLE_MAX = 60;
export const LINK_URL_MAX = 500;

/**
 * The address as the browser reads it, when it is an https address with a real host and no name or password,
 * whatever its length. Null for anything else.
 *
 * The address kept is the parsed one (`URL.href`), never the one typed. The parser is more forgiving than the
 * database's rule (lower-case `https://` first) and than a redirect (a header may hold no control character): it
 * reads `HTTPS://x.com` and `https:\\x.com`, drops a tab or a line break pasted into the middle, and writes
 * non-ASCII characters out in ASCII. What it answers is accepted by both, so a link that passes here can never
 * fail later, in the database or when a visitor taps it.
 */
function readHttpsAddress(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const hasRealHost = url.hostname.includes(".");
  const hasLogin = url.username !== "" || url.password !== "";
  if (url.protocol !== "https:" || !hasRealHost || hasLogin) return null;
  return url.href;
}

/** The address to keep, or null when a visitor may not be sent there or it is longer than the database takes. */
export function cleanLinkUrl(raw: string): string | null {
  const address = readHttpsAddress(raw);
  return address !== null && address.length <= LINK_URL_MAX ? address : null;
}

export function linkTitleProblem(raw: string, words = pickProfileWords(asked()).makerPage): string | null {
  const title = raw.trim();
  if (!title || title.includes("\0")) return words.title;
  return title.length > LINK_TITLE_MAX ? words.titleLong : null;
}

/** What is wrong with a link a maker typed, in a person's words, or null when it is fine. First problem found wins. */
export function linkProblem(
  input: { title: string; url: string },
  words = pickProfileWords(asked()).makerPage,
): string | null {
  const problem = linkTitleProblem(input.title, words);
  if (problem) return problem;
  // Measured twice: as typed (so a huge paste is refused before it is parsed) and as kept (a short address with
  // non-ASCII characters grows once they are written out).
  if (input.url.trim().length > LINK_URL_MAX) return words.addressLong;
  const address = readHttpsAddress(input.url);
  if (address === null) return words.https;
  if (address.length > LINK_URL_MAX) return words.addressLong;
  return null;
}

/** Where a game somewhere else lives, by the host of its address, for its card. */
const SITE_NAMES: ReadonlyMap<string, keyof ProfileWords["makerPage"]["sites"]> = new Map([
  ["store.steampowered.com", "steam"],
  ["itch.io", "itch"],
  ["play.google.com", "google"],
  ["apps.apple.com", "apple"],
  ["store.epicgames.com", "epic"],
  ["www.gog.com", "gog"],
  ["gog.com", "gog"],
]);

/** Where a game somewhere else lives, using the site name or the address itself. */
export function siteNameOf(url: string, sites = pickProfileWords(asked()).makerPage.sites): string {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    // An address that was kept has passed `cleanLinkUrl`, so this is only a safety net.
    return url;
  }
  // Every maker has their own `name.itch.io`.
  if (host.endsWith(".itch.io")) return sites.itch;
  const site = SITE_NAMES.get(host);
  return site ? sites[site] : host.replace(/^www\./, "");
}

/** The list with `id` swapped with its neighbour; unchanged at either end or for an id that is not in it. */
export function moveLink(ids: readonly string[], id: string, direction: "up" | "down"): string[] {
  const moved = [...ids];
  const from = moved.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  const mine = moved[from];
  const neighbour = moved[to];
  // An id that is not here, or a move off either end, leaves the list as it was.
  if (mine === undefined || neighbour === undefined) return moved;
  moved[from] = neighbour;
  moved[to] = mine;
  return moved;
}

export interface LinkInput {
  title: string;
  url: string;
  kind: "link" | "game_elsewhere" | "social";
}

export function readLink(
  input: LinkInput,
  words = pickProfileWords(asked()).makerPage,
): LinkInput | { problem: string } {
  if (!["link", "game_elsewhere", "social"].includes(input.kind)) return { problem: words.kind };
  const problem = linkProblem(input, words);
  const url = cleanLinkUrl(input.url);
  if (problem || !url) return { problem: problem ?? words.https };
  if (input.kind === "social" && !socialSiteOf(url)) return { problem: words.unknown };
  return { title: input.title.trim(), kind: input.kind, url };
}
