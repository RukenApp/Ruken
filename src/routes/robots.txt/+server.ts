import { isPublicHost, PUBLIC_ORIGIN } from "../../features/shell/host.ts";
import type { RequestHandler } from "./$types";

const privatePaths = ["/api/", "/jobs/", "/webhooks/", "/settings", "/me", "/inbox", "/make", "/studio", "/staff", "/join", "/play/"];

export const GET: RequestHandler = ({ url }) => {
  const rules = isPublicHost(url.hostname)
    ? ["Allow: /", ...privatePaths.map(path => "Disallow: " + path), "Sitemap: " + PUBLIC_ORIGIN + "/sitemap.xml"]
    : ["Disallow: /"];
  return new Response(["User-agent: *", ...rules, ""].join("\n"), { headers: {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "public, max-age=3600",
    vary: "host",
  } });
};
