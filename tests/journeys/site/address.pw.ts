import { expect, test } from "@playwright/test";
import { KINDS } from "../../../src/features/letters/letters.browser.ts";
import { newestFirst } from "../../../src/features/pages/company/posts.ts";
import { articlesOf, topics } from "../../../src/features/pages/help/articles.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

test("an old address from V1 lands on its new page", async ({ page }) => {
  for (const [path, target] of [
    ["/me/computers", "/settings/devices"],
    ["/healthz", "/health"],
    ["/goodbye", "/"],
  ] as const) {
    const response = await page.request.get(path + "?a=%2F", { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(target + "?a=%2F");
    expect(response.headers()["x-robots-tag"]).toBe("noindex");
  }
  await openApp(page, "/goodbye");
  await expect(page).toHaveURL("/");
  await waitForState(page.locator("[data-home]"), "game");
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
  const paths = [
    "/",
    "/how-we-choose",
    "/for-makers",
    "/how-makers-are-paid",
    "/about",
    "/press",
    "/apps",
    "/news",
    ...newestFirst.map(id => "/news/" + id),
    "/rules",
    "/contact",
    ...KINDS.map(kind => "/contact/" + kind),
    "/copyright",
    "/accessibility",
    "/licenses",
    "/terms",
    "/privacy",
    "/cookies",
    "/help",
    ...topics.map(t => "/help/topic/" + t),
    ...articlesOf().map(a => "/help/" + a),
    "/legal/maker-agreement",
  ];
  const listed = Array.from((await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>(.*)<\/url>/g), match => match);
  const plain = listed.map(([, address]) => address!).filter(address => !address.includes("?lang="));
  expect(plain.slice(0, paths.length)).toEqual(paths.map(path => "https://ruken.io" + path));
  // Once anyone can join, games and grown-up makers follow the pages to read.
  for (const more of plain.slice(paths.length)) expect(more).toMatch(/^https:\/\/ruken\.io\/(g\/|@)/);
  // A page in every language has an address for each, and each names the others.
  const spanish = listed.find(([, address]) => address === "https://ruken.io/about?lang=es")!;
  expect(spanish[2]).toContain('hreflang="x-default" href="https://ruken.io/about"');
  expect(spanish[2]).toContain('hreflang="ja" href="https://ruken.io/about?lang=ja"');
  expect(listed.some(([, address]) => address === "https://ruken.io/terms?lang=es")).toBe(true);
  await openApp(page, "/about");
  expect((await page.request.get("/about")).headers()["x-robots-tag"]).toBe("noindex");

  // Browsers and search engines ask for it unasked. Without the file, each one was sent a whole page that says nothing is there.
  const icon = await page.request.get("/favicon.ico");
  expect(icon.status()).toBe(200);
  expect((await icon.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));

  const assets = [
    ["icon", "/favicon.ico", "48x48"],
    ["icon", "/icon-192.png", "192x192"],
    ["apple-touch-icon", "/apple-touch-icon.png", "180x180"],
    ["manifest", "/site.webmanifest", null],
  ] as const;
  await expect(page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')).toHaveCount(
    assets.length,
  );
  for (const [rel, href, sizes] of assets) {
    const link = page.locator(sizes ? `link[rel="${rel}"][sizes="${sizes}"]` : `link[rel="${rel}"]`);
    await expect(link).toHaveJSProperty("href", new URL(href, page.url()).href);
    const asset = await page.request.get(href);
    expect(asset.status()).toBe(200);
    if (rel === "manifest") {
      // Put on a phone's home screen, Ruken opens as an app, on the feed.
      const about = (await asset.json()) as { icons: { src: string; sizes: string }[] };
      expect(about).toMatchObject({ short_name: "Ruken", start_url: "/feed", display: "standalone" });
      expect(about.icons.map(({ sizes }) => sizes)).toEqual(["192x192", "512x512", "512x512"]);
      for (const { src, sizes } of about.icons) {
        const picture = await (await page.request.get(src)).body();
        // A PNG says its width and height in bytes 16 to 23.
        expect(picture.readUInt32BE(16) + "x" + picture.readUInt32BE(20), src).toBe(sizes);
      }
    } else if (href.endsWith(".ico")) {
      expect((await asset.body()).subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
    } else {
      expect(asset.headers()["content-type"]).toBe("image/png");
      expect((await asset.body()).subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
  }
});

test("each page to read has its own name, and a link to it shows a card with its picture", async ({ page }) => {
  const paths = [
    "/",
    "/how-we-choose",
    "/for-makers",
    "/how-makers-are-paid",
    "/about",
    "/news",
    "/news/open",
    "/news/friends",
    "/press",
    "/help",
    "/help/topic/making",
    "/help/github",
    "/terms",
    "/privacy",
    "/cookies",
    "/legal/maker-agreement",
  ];
  const said = (name: string) => page.locator(`meta[name="${name}"], meta[property="${name}"]`);
  const names = new Set<string>();
  const pictures: Record<string, string> = {};
  for (const path of paths) {
    await openApp(page, path);
    const name = await page.title();
    expect(name, path).toMatch(path === "/" ? /^Ruken - The Everyday Console$/ : /^(?!Ruken - ).+ - Ruken$/);
    names.add(name);
    await expect(page.locator('link[rel="canonical"]'), path).toHaveAttribute("href", "https://ruken.io" + path);
    await expect(said("description"), path).toHaveAttribute("content", /\S/);
    const line = (await said("description").getAttribute("content"))!;
    for (const card of ["og", "twitter"]) {
      await expect(said(card + ":title"), path).toHaveAttribute("content", name);
      await expect(said(card + ":description"), path).toHaveAttribute("content", line);
    }
    const picture = (await said("og:image").getAttribute("content"))!;
    const file = new URL(picture).pathname;
    pictures[path] = file;
    await expect(said("twitter:image"), path).toHaveAttribute("content", picture);
    expect(new URL(picture).origin, path).toBe("https://ruken.io");
    await expect(said("twitter:card"), path).toHaveAttribute("content", "summary_large_image");
    const answer = await page.request.get(file);
    expect(answer.status(), path).toBe(200);
    expect(answer.headers()["content-type"], path).toMatch(/^image\/(jpeg|png)$/);
  }
  expect(names.size).toBe(paths.length);
  // Home shows its game's own picture, and a page with none shows Ruken's own.
  expect(pictures["/"]).toMatch(/^\/media\/clips\/.+\/poster\.jpg$/);
  expect(pictures["/about"]).toMatch(/\.jpg$/);
  expect(pictures["/terms"]).toBe("/share.png");

  await openApp(page, "/");
  const facts = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(facts["@graph"].map((one: { "@type": string }) => one["@type"])).toEqual(["Organization", "WebSite"]);
});
