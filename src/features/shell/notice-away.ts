/** A group such as (public) is in the id, but not in the address. */
export const plainId = (routeId: string) => routeId.replace(/\/\([^/]+\)/g, "") || "/";

const later = new Set(["/cookies", "/privacy", "/play/[slug]", "/try/[token]", "/stop-emails/[token]"]);
const machine = new Set([
  "/robots.txt",
  "/sitemap.xml",
  "/.well-known/security.txt",
  "/make/github",
  "/make/github/callback",
  "/out/[link]",
  "/locked/details",
  "/p/[token]",
  "/i/[token]",
  "/errors-check",
]);

/** Where the cookie notice stays away. The frame asks only this: the list of where it shows (consent-routes.ts) stays out of every page's script. */
export function noticeAway(routeId: string): "defer" | "machine" | undefined {
  const id = plainId(routeId);
  if (later.has(id) || id.startsWith("/parent/")) return "defer";
  if (machine.has(id) || /^\/(health|(?:api|apps\/get|jobs|webhooks|media)\/)/.test(id)) return "machine";
}
