import { consentRoute } from "./consent-routes.ts";
import { environmentOf } from "./errors.ts";

export const PUBLIC_HOST = "ruken.io";
export const PUBLIC_ORIGIN = "https://" + PUBLIC_HOST;

export function isPublicHost(hostname: string) {
  return hostname === PUBLIC_HOST;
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
  if (url.pathname === "/healthz" || consentRoute(routeId ?? "") === "machine") return;
  if (!URL.canParse(siteOrigin) || !isPublicHost(new URL(siteOrigin).host)) return;

  // A path starting with // would supply its own host if resolved against a base.
  const copy = new URL(url);
  copy.protocol = "https:";
  copy.host = PUBLIC_HOST;
  if (copy.origin === PUBLIC_ORIGIN) return copy.href;
}
