// Every new or changed link is looked at through the LinkChecker before anyone else sees it (staff spec, section
// 5.2). `local` is real and is what production uses: rules about the address alone, with nothing sent anywhere.
// Nothing here can cost money: a service that does goes through the Looker, which sets it aside first.
import type { Finding } from "./picture-check.ts";

export interface LinkChecker {
  readonly name: "local" | "fake";
  /** The caller treats a throw, or no answer in 5 seconds, as `unsure`. */
  check(link: { url: string }): Promise<Finding>;
}

/** Addresses that hide where they lead. A site's own short address (youtu.be, discord.gg) says whose it is. */
const SHORTENERS = [
  "adf.ly",
  "bit.ly",
  "bl.ink",
  "buff.ly",
  "cutt.ly",
  "goo.gl",
  "is.gd",
  "lnkd.in",
  "ow.ly",
  "rb.gy",
  "rebrand.ly",
  "s.id",
  "shorturl.at",
  "t.co",
  "t.ly",
  "tiny.cc",
  "tinyurl.com",
  "v.gd",
];

const isOn = (host: string, site: string) => host === site || host.endsWith("." + site);

/** Whether one letter changed, missing, added or swapped with its neighbour turns one word into the other. */
function oneSlipApart(a: string, b: string): boolean {
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  const [left, right] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];
  return (left.length <= 1 && right.length <= 1) || (left.length === 2 && left[1]! + left[0]! === right);
}

/** A host that is not Ruken's own but could be read as `ruken.io`. */
function looksLikeRuken(host: string): boolean {
  if (isOn(host, "ruken.io")) return false;
  const read = host.replace(/0/g, "o").replace(/[1l]/g, "i").replace(/3/g, "e");
  const [name = "", ending] = read.split(".").slice(-2);
  return (
    /(^|[.-])ruken[.-]?io($|[.-])/.test(read) ||
    // `ruken` on another ending, two-part endings such as `co.uk` included.
    /(^|\.)ruken\.((co|com|net|org)\.)?[a-z]+$/.test(read) ||
    (ending === "io" && (name.includes("ruken") || oneSlipApart(name, "ruken")))
  );
}

/** The first thing wrong with an address, as a short code, or null when nothing is. */
function problemOf(address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return "not_an_address";
  }
  if (url.protocol !== "https:") return "not_https";
  if (url.username || url.password) return "login";
  // The parser has lower-cased the host, written every form of an IPv4 address with dots and put IPv6 in brackets.
  const host = url.hostname.replace(/\.+$/, "");
  if (host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) return "ip_address";
  if (!host.includes(".")) return "not_an_address";
  if (url.port) return "port";
  if (/(^|\.)xn--/.test(host)) return "punycode";
  if (looksLikeRuken(host)) return "looks_like_ruken";
  return SHORTENERS.some(site => isOn(host, site)) ? "short_link" : null;
}

/** The rules that need no network. A short link is not wrong, only unreadable, so a person looks. */
export function createLocalLinkChecker(): LinkChecker {
  return {
    name: "local",
    async check({ url }) {
      const saw = problemOf(url);
      if (saw === "short_link") return { verdict: "unsure", sure: 0, saw };
      return { verdict: saw ? "no" : "fine", sure: 100, saw: saw ?? "" };
    },
  };
}

/** The seeded host the fake refuses. `.example` is kept for examples, so it is nobody's site. */
export const UNSAFE_TEST_HOST = "unsafe-site.example";

/** `local`, and one seeded host that is unsafe. For previews and tests; production never gets it. */
export function createFakeLinkChecker(): LinkChecker {
  const local = createLocalLinkChecker();
  return {
    name: "fake",
    async check(link) {
      const found = await local.check(link);
      if (found.verdict !== "fine" || !isOn(new URL(link.url).hostname.replace(/\.+$/, ""), UNSAFE_TEST_HOST))
        return found;
      return { verdict: "no", sure: 100, saw: "unsafe_site" };
    },
  };
}
