import { expect, test } from "bun:test";
import { isPublicHost, publicAddress } from "../../../src/features/shell/host.ts";
import { GET as robots } from "../../../src/routes/robots.txt/+server.ts";

const worker = "https://ruken.example.workers.dev";
const site = "https://ruken.io";

test("only replaces the origin, even when a path looks like another host", () => {
  for (const method of ["GET", "HEAD"]) {
    for (const path of ["//evil.com", "/\\evil.com", "/%2F%2Fevil.com", "/about", "/unknown"]) {
      const url = new URL(worker + path + "?a=%2F&b=1+2&a=3");
      const location = publicAddress(url, method, path === "/about" ? "/about" : null, site);
      expect(new URL(location!).origin).toBe(site);
      expect(location).toBe(site + url.pathname + url.search);
      expect(url.origin).toBe(worker);
    }
  }
});

test("leaves machine calls, writes, previews and pre-switch traffic where they arrived", () => {
  for (const route of ["/health", "/jobs/purge", "/webhooks/vendor", "/api/v1/games", "/media/[...key]",
    "/make/github/callback", "/robots.txt", "/sitemap.xml", "/out/[link]", "/p/[token]"]) {
    expect(publicAddress(new URL(worker + route), "GET", route, site)).toBeUndefined();
  }
  expect(publicAddress(new URL(worker + "/healthz"), "GET", null, site)).toBeUndefined();
  for (const host of ["ruken.internal", "localhost", "127.0.0.1", "ruken.io", "pr-5-ruken-preview.example.workers.dev", "workers.dev.example"]) {
    expect(publicAddress(new URL("https://" + host), "GET", "/", site)).toBeUndefined();
  }
  for (const origin of [worker, site + ".example", ""]) {
    expect(publicAddress(new URL(worker), "GET", "/", origin)).toBeUndefined();
  }
  expect(publicAddress(new URL(worker), "POST", "/", site)).toBeUndefined();
});

test("only the public host allows crawling and names the public sitemap", async () => {
  expect(isPublicHost("ruken.io")).toBeTrue();
  expect(isPublicHost("www.ruken.io")).toBeFalse();
  const answer = await robots({ url: new URL(site) } as never);
  expect(await answer.text()).toBe([
    "User-agent: *", "Allow: /", "Disallow: /api/", "Disallow: /jobs/", "Disallow: /webhooks/",
    "Disallow: /settings", "Disallow: /me", "Disallow: /inbox", "Disallow: /make", "Disallow: /studio", "Disallow: /staff",
    "Disallow: /join", "Disallow: /play/", "Sitemap: https://ruken.io/sitemap.xml", "",
  ].join("\n"));
});
