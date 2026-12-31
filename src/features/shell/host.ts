import { environmentOf } from "./errors.ts";
import { machineRoute } from "./machine-routes.ts";

export const PUBLIC_HOST = "ruken.io";
export const PUBLIC_ORIGIN = "https://" + PUBLIC_HOST;

export function isPublicHost(hostname: string) {
  return hostname === PUBLIC_HOST;
}

/** Whether search engines must leave out what this address answers: all of a preview, what one creator posted, also when it isn't there, and the link that stops one person's emails. */
export function unlisted(url: URL) {
  // Kit reads an escaped letter as the letter.
  if (!isPublicHost(url.hostname)) return true;
  const path = url.pathname.replace(/%[0-9a-f]{2}/gi, escape => String.fromCharCode(parseInt(escape.slice(1), 16)));
  return /^\/(?:c|media\/fan|stop-emails)\//i.test(path);
}

export function httpsAddress(url: URL): string | undefined {
  if (!isPublicHost(url.hostname) || url.protocol !== "http:" || url.port) return;
  const copy = new URL(url);
  copy.protocol = "https:";
  if (copy.origin === PUBLIC_ORIGIN) return copy.href;
}

export function publicAddress(url: URL, method: string, routeId: string | null, siteOrigin: string) {
  if (method !== "GET" && method !== "HEAD") return;
  if (!url.hostname.endsWith(".workers.dev") || environmentOf(url.hostname) !== "production") return;
  if (url.pathname === "/healthz" || machineRoute(routeId ?? "")) return;
  if (!URL.canParse(siteOrigin) || !isPublicHost(new URL(siteOrigin).host)) return;

  // A path starting with // would supply its own host if resolved against a base.
  const copy = new URL(url);
  copy.protocol = "https:";
  copy.host = PUBLIC_HOST;
  if (copy.origin === PUBLIC_ORIGIN) return copy.href;
}
