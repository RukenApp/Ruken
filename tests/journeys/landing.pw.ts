import { expect, test, type Page } from "@playwright/test";
import { words as site } from "../../src/lib/words/site/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { catchPostHog, toSentry } from "../support/stand-ins.ts";
import { waitForState } from "../support/wait.ts";

const { landing: w, foot } = site;
async function landing(page: Page, path = "/") {
  await openApp(page, path);
  await waitForState(page.locator(".landing"), "ready");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://ruken.io/");
}

test("a stranger reads what Ruken is, in order, and goes to the feed", async ({ page }) => {
  for (const path of ["/about", "/"]) {
    const response = await page.request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    await landing(page, path);
    await expect(page).toHaveTitle(w.title);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", w.title);
    await expect(page.locator("header a.corner")).toHaveAttribute("href", "/sign-in");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /^https:\/\/ruken\.io\//);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(w.headline + " " + w.anywhere);
  await expect(page.locator(".news, .landing h2:visible, footer nav b")).toHaveText([
    w.news, w.players.title, w.makers.title, w.price, w.how, w.safety, w.page, w.pay,
    w.play, w.made, w.open, foot.players, foot.makers, foot.smallPrint,
  ]);
  await expect(page.locator(".rate")).toHaveText(w.selective);
  await expect(page.locator(".landing")).not.toContainText(/Get the apps|Bring a fan|Open to work|Cancel any time in Settings/i);
  await expect(page.locator("#price")).toContainText(words.join.price);
  await page.locator("#start").click();
  await expect(page).toHaveURL("/feed");
});

test("a signed-in person opening ruken.io lands on the feed, and About shows them the way back", async ({ page }) => {
  const account = await player(page);
  try {
    const response = await page.request.get("/", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/feed");
    await openApp(page, "/");
    await expect(page).toHaveURL("/feed");
    await landing(page, "/about");
    await page.getByRole("link", { name: w.back }).click();
    await expect(page).toHaveURL("/feed");
  } finally {
    await account.cleanup();
  }
});

test("a maker goes from the landing to the help for makers", async ({ page }) => {
  await landing(page);
  await page.locator("#makers").getByRole("link", { name: foot.makerHelp }).click();
  await expect(page).toHaveURL("/help/topic/making");
  await expect(page.locator(".help h1")).toBeVisible();
});

test("the landing's foot leads to the terms and the privacy pages, with no underline", async ({ page }) => {
  for (const path of ["/terms", "/privacy"]) {
    await landing(page);
    for (const link of await page.locator("footer a").all()) await expect(link).toHaveCSS("text-decoration-line", "none");
    await page.locator(`footer a[href="${path}"]`).press("Enter");
    await expect(page).toHaveURL(path);
    await waitForState(page.locator(".long-read"), "ready");
  }
});

test("the landing links to Ruken's code on GitHub", async ({ page }) => {
  await landing(page);
  const repo = "https://github.com/RukenApp/Ruken";
  await page.route(repo, route => route.fulfill({ contentType: "text/plain", body: "Ruken" }));
  await page.getByRole("link", { name: w.seeCode }).click();
  await expect(page).toHaveURL(repo);
});

test("the wall shows games a stranger may see, and the page stands with none", async ({ page }) => {
  await landing(page);
  await waitForState(page.locator(".wall"), "ready");
  await expect(page.locator("video")).toHaveCount(0);
  const tiles = page.locator(".wall a");
  expect(await tiles.count()).toBeGreaterThan(0);
  expect(await tiles.count()).toBeLessThanOrEqual(6);
  for (const tile of await tiles.all()) {
    await expect(tile).toHaveAccessibleName(/.+/);
    await expect(tile).not.toHaveAttribute("href", /test-(night|soon|cloud)$/);
    await expect(tile.locator("img")).toHaveJSProperty("complete", true);
  }
  for (const path of ["/", "/about"]) {
    const response = await page.goto("http://localhost:4174" + path);
    expect(response?.status()).toBe(200);
    await waitForState(page.locator(".wall"), "empty");
    await expect(page.locator("#start")).toBeVisible();
  }
});

test("the blue button is on the first screen at every size", async ({ page }) => {
  await landing(page);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  for (const [width, height] of [[1024,640], [1080,660], [1133,590], [1024,520]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#start")).toBeInViewport({ ratio: 1 });
  }
  await expect(page.locator("#start")).toHaveCSS("background-color", "rgb(0, 110, 184)");
});

test("every link on the landing and its foot goes somewhere", async ({ page }) => {
  await landing(page);
  const links = page.locator(".landing a:visible");
  const paths = await links.evaluateAll(nodes => nodes.map(node => node.getAttribute("href")!));
  for (const [index, path] of paths.entries()) {
    if (path === w.github) continue;
    const link = links.nth(index);
    await expect(link).toHaveAttribute("href", path);
    if (path.startsWith("#")) {
      await link.press("Enter");
      await expect(page).toHaveURL("/" + path);
      await expect(page.locator(path)).toBeInViewport();
    } else {
      await link.click();
      await expect(page).not.toHaveURL(/\/$/);
      await waitForState(pageRoot(page), "ready");
      await expect(page.getByRole("heading", { name: words.notFound.title })).toHaveCount(0);
      expect((await page.request.get(path)).ok(), path).toBe(true);
    }
    await landing(page);
  }
});

test("a new visitor is tracked by nothing until they choose", async ({ context }) => {
  const posthog = await catchPostHog(context);
  const reports: string[] = [];
  context.on("request", request => { if (toSentry(request)) reports.push(request.url()); });
  for (const path of ["/", "/about", "/terms", "/help", "/help/github"]) {
    // Each address is a first visit. Navigating an existing tab saves Kit history on pagehide.
    const page = await context.newPage();
    await openApp(page, path, "preserve");
    await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "open");
    await expect(pageRoot(page)).toHaveAttribute("data-errors", "off");
    await expect(pageRoot(page)).toHaveAttribute("data-analytics", "off");
    expect(await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)])).toEqual([]);
    expect(await context.cookies()).toEqual([]);
    expect([...reports, ...posthog]).toEqual([]);
    await page.close();
  }
});
