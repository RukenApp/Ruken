import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { consentRoute } from "../../../src/features/shell/consent-routes.ts";

it("classifies every page and endpoint, including server-only routes", () => {
  const files = readdirSync("src/routes", { recursive: true, encoding: "utf8" });
  const routes = new Set(files.filter((path) => /(^|\/)\+(page|server)\./.test(path))
    .map((path) => dirname(path) === "." ? "/" : "/" + dirname(path)));
  expect(consentRoute("/unknown")).toBeUndefined();
  expect(consentRoute("/play/[slug]")).toBe("defer");
  expect(consentRoute("/api/games/[slug]/report")).toBe("machine");
  expect(consentRoute("/make/[game]/playtesters")).toBe("show");
  expect(consentRoute("/p/[token]")).toBe("machine");
  for (const id of ["/staff", "/staff/games", "/staff/games/[slug]", "/staff/reports", "/staff/reports/[slug]",
    "/studio", "/make", "/make/new", "/make/[game]/[question=question]", "/make/[game]/agreement", "/make/[game]", "/make/[game]/play", "/make/[game]/report",
    "/make/[game]/check", "/make/[game]/page", "/make/[game]/page/post", "/make/[game]/clips", "/make/[game]/numbers", "/legal/maker-agreement",
    "/make/page", "/make/page/[room]", "/make/page/links", "/make/page/links/[link]",
    "/make/page/links/[link]/where", "/make/page/take-down"]) {
    expect(routes.has(id), id).toBe(true);
    expect(consentRoute(id)).toBe("show");
  }
  expect(routes.has("/feed")).toBe(true);
  for (const id of routes) {
    const expected = /^\/(privacy$|cookies$|parent\/|play\/)/.test(id) ? "defer"
      : /^\/(api\/|p\/|out\/|jobs\/|webhooks\/|health|make\/github(?:\/callback)?$|media\/|errors-check$)/.test(id) ? "machine" : "show";
    expect(consentRoute(id), id).toBe(expected);
  }
});

it.each([
  "/me/games", "/me/feed", "/g/[slug]/reviews/write", "/g/[slug]/talks/[talk=id]",
  "/make/[game]/reviews", "/make/[game]/talks", "/staff/reports/post/[kind=post]/[id=id]",
])("shows consent on %s", id => {
  expect(consentRoute(id)).toBe("show");
});

it("only analytics touches optional device storage", () => {
  const sources = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => !file.includes("generated/") && /\.(?:[tj]s|svelte|html)$/.test(file));
  expect(sources.filter((file) => /\b(localStorage|sessionStorage|indexedDB|caches)\b/.test(readFileSync("src/" + file, "utf8"))))
    .toEqual(["features/shell/analytics.ts"]);
});
