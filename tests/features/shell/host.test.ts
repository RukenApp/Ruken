import { expect, mock, test } from "bun:test";
import "../../support/worker.ts";
import { atBackDoor, httpsAddress, isPublicHost, publicAddress, unlisted } from "../../../src/features/shell/host.ts";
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
  for (const route of [
    "/health",
    "/jobs/purge",
    "/webhooks/vendor",
    "/api/v1/games",
    "/media/[...key]",
    "/make/github/callback",
    "/robots.txt",
    "/sitemap.xml",
    "/out/[link]",
    "/p/[token]",
  ]) {
    expect(publicAddress(new URL(worker + route), "GET", route, site)).toBeUndefined();
  }
  expect(publicAddress(new URL(worker + "/healthz"), "GET", null, site)).toBeUndefined();
  for (const host of [
    "ruken.internal",
    "localhost",
    "127.0.0.1",
    "ruken.io",
    "pr-5-ruken-preview.example.workers.dev",
    "workers.dev.example",
  ]) {
    expect(publicAddress(new URL("https://" + host), "GET", "/", site)).toBeUndefined();
  }
  for (const origin of [worker, site + ".example", ""]) {
    expect(publicAddress(new URL(worker), "GET", "/", origin)).toBeUndefined();
  }
  expect(publicAddress(new URL(worker), "POST", "/", site)).toBeUndefined();
});

test("answers the jobs only to the Worker itself, and little at Cloudflare's own name for it", () => {
  const shut = (host: string, id: string | null, path = id ?? "/", origin = site) =>
    atBackDoor(new URL("https://" + host + path), id, origin);
  for (const host of ["ruken.io", "ruken.example.workers.dev"]) {
    expect(shut(host, "/jobs/money")).toBeTrue();
    // The Owner's two runbooks.
    expect(shut(host, "/jobs/first-owner")).toBeFalse();
    expect(shut(host, "/jobs/staff-code-reset")).toBeFalse();
  }
  for (const host of ["ruken.internal", "localhost", "pr-5-ruken-preview.example.workers.dev"])
    expect(shut(host, "/jobs/money")).toBeFalse();
  const back = "ruken.example.workers.dev";
  for (const id of ["/", "/api/accounts/sign-in", "/api/v1/games", "/media/[...key]", "/staff/sign-in", null])
    expect(shut(back, id, "/"), String(id)).toBeTrue();
  for (const id of ["/health", "/webhooks/twilio"]) expect(shut(back, id)).toBeFalse();
  expect(shut(back, null, "/healthz")).toBeFalse();
  for (const id of ["/", "/api/v1/games", null]) expect(shut("ruken.io", id, "/")).toBeFalse();
  // Before the site had its own name, this one was the site.
  expect(shut(back, "/", "/", worker)).toBeFalse();
});

test("only the public host allows crawling and names the public sitemap", async () => {
  expect(isPublicHost("ruken.io")).toBeTrue();
  expect(isPublicHost("www.ruken.io")).toBeFalse();
  const answer = await robots({ url: new URL(site) } as never);
  expect(await answer.text()).toBe(
    [
      "User-agent: *",
      "Allow: /",
      "Allow: /media/",
      "Disallow: /api/",
      "Disallow: /jobs/",
      "Disallow: /webhooks/",
      "Disallow: /settings",
      "Disallow: /me",
      "Disallow: /inbox",
      "Disallow: /make",
      "Disallow: /studio",
      "Disallow: /staff",
      "Disallow: /join",
      "Disallow: /play/",
      "Sitemap: https://ruken.io/sitemap.xml",
      "",
    ].join("\n"),
  );
});

test("upgrades public HTTP without changing the path, query or original URL", () => {
  for (const path of ["/", "/feed?a=%2F&b=1+2&a=3", "//evil.com", "/%2F%2Fevil.com"]) {
    const url = new URL("http://ruken.io" + path);
    expect(httpsAddress(url)).toBe(site + path);
    expect(url.protocol).toBe("http:");
  }
});

test("leaves HTTPS, other hosts and non-default HTTP ports alone", () => {
  expect(httpsAddress(new URL(site))).toBeUndefined();
  for (const host of [
    "localhost",
    "127.0.0.1",
    "ruken.internal",
    "www.ruken.io",
    "ruken.example.workers.dev",
    "ruken.io:8080",
    "ruken.io:443",
  ]) {
    expect(httpsAddress(new URL("http://" + host))).toBeUndefined();
  }
});

test("keeps search engines out of every preview, and on the public host out of what creators post, however its address is written", () => {
  for (const path of [
    "/c/abc",
    "/c/",
    "/%63/abc",
    "/c/abc?a=1",
    "/c/a/b",
    "/stop-emails/a.b",
    "/media/fan/a",
    "/%6dedia/%66an/a",
  ])
    expect(unlisted(new URL(site + path)), path).toBeTrue();
  for (const path of ["/", "/c", "/cookies", "/g/c", "/g/c/x", "/@c/"])
    expect(unlisted(new URL(site + path)), path).toBeFalse();
  expect(unlisted(new URL(worker + "/"))).toBeTrue();
});

test("redirects before reading cookies and sends HSTS only on public HTTPS", async () => {
  mock.module("$app/env", () => ({ version: "test" }));
  mock.module(
    "../../../src/lib/server/generated/prisma/client.ts",
    () => import("../../support/generated/prisma/client.ts"),
  );
  const { handle } = await import("../../../src/hooks.server.ts");
  const visit = (url: string) => handle({ event: { url: new URL(url), request: new Request(url) } } as never);
  const redirect = await visit("http://ruken.io/feed?a=1");
  expect(redirect.status).toBe(308);
  expect(redirect.headers.get("location")).toBe(site + "/feed?a=1");
  expect(redirect.headers.has("set-cookie")).toBeFalse();
  expect(redirect.headers.has("strict-transport-security")).toBeFalse();
  expect((await visit("http://ruken.io/followed")).headers.get("location")).toBe(site + "/followed");
  expect((await visit(site + "/followed")).headers.get("strict-transport-security")).toBe("max-age=31536000");
  expect((await visit(worker + "/followed")).headers.has("strict-transport-security")).toBeFalse();
  expect((await visit(site + "/followed")).headers.has("x-robots-tag")).toBeFalse();
  expect((await visit(worker + "/followed")).headers.get("x-robots-tag")).toBe("noindex");
  // Every answer under /c/, and not only the page.
  expect((await visit("http://ruken.io/c/abc")).headers.get("x-robots-tag")).toBe("noindex");
  const path = "/studio/creator/streams/back/twitch";
  const url = new URL("http://ruken.io" + path + "?state=private&code=private");
  const event = { url, locals: {}, request: new Request(url) };
  const moved = await handle({ event } as never);
  expect(moved.headers.get("location")).toBe(site + path);
  expect(event.request.url).toBe("http://ruken.io" + path);
  for (const encoded of [
    "/%73tudio/creator/streams/back/kick",
    "/studio/creator/streams/fake/%73ign-in",
    "/studio/creator/streams/back/%zz",
  ]) {
    const url = new URL("http://ruken.io" + encoded + "?state=private&code=private");
    const request = { url, locals: {}, request: new Request(url) };
    const answer = await handle({ event: request } as never);
    expect(answer.headers.get("location")).toBe(site + encoded);
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
    expect(request.request.url).toBe("http://ruken.io" + encoded);
  }
  for (const path of ["/studio/creator", "/studio/creator/", "/studio/creator/streams"])
    expect((await visit("http://ruken.io" + path)).headers.get("cache-control")).toBe("private, no-store");
  expect((await visit("http://ruken.io/studio/creators")).headers.has("cache-control")).toBeFalse();
});
