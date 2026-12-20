import { expect, test } from "@playwright/test";
import { articles, topics } from "../../../src/features/pages/help/articles.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

test("an old address from V1 lands on its new page", async ({ page }) => {
  for (const [path, target] of [["/me/computers", "/settings/devices"], ["/healthz", "/health"], ["/goodbye", "/"]] as const) {
    const response = await page.request.get(path + "?a=%2F", { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(target + "?a=%2F");
    expect(response.headers()["x-robots-tag"]).toBe("noindex");
  }
  await openApp(page, "/goodbye");
  await expect(page).toHaveURL("/");
  await waitForState(page.locator(".landing"), "ready");
});

test("a maker's old address without the @ opens their page", async ({ page }) => {
  const response = await page.request.get("/test-pixel", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/@test-pixel");
  expect(response.headers()["cache-control"]).toContain("no-store");
  await openApp(page, "/test-pixel");
  await expect(page).toHaveURL("/@test-pixel");
  await waitForState(page.locator("[data-maker-page]"), "ready");
});

test("robots and the sitemap answer, and a preview is kept out of search", async ({ page }) => {
  const robots = await page.request.get("/robots.txt");
  const sitemap = await page.request.get("/sitemap.xml");
  expect(robots.headers()["content-type"]).toBe("text/plain; charset=utf-8");
  expect(sitemap.headers()["content-type"]).toBe("application/xml; charset=utf-8");
  for (const response of [robots, sitemap]) {
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("public, max-age=3600");
    expect(response.headers().vary?.toLowerCase()).toContain("host");
    expect(response.headers()["x-robots-tag"]).toBe("noindex");
  }
  expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
  const paths = ["/", "/terms", "/privacy", "/cookies", "/help", ...topics.map(t => "/help/topic/" + t),
    ...articles.map(a => "/help/" + a), "/legal/maker-agreement"];
  expect(Array.from((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]))
    .toEqual(paths.map(path => "https://ruken.io" + path));
  await openApp(page, "/about");
  expect((await page.request.get("/about")).headers()["x-robots-tag"]).toBe("noindex");
  for (const rel of ["icon", "manifest"]) {
    const href = await page.locator('link[rel="' + rel + '"]').getAttribute("href");
    const asset = await page.request.get(href!);
    expect(asset.status()).toBe(200);
    if (rel === "icon") expect(await asset.text()).toContain("<svg");
    else expect(await asset.json()).toEqual({ name: "Ruken", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] });
  }
});
