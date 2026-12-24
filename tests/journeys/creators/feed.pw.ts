import { expect, test, type Page } from "@playwright/test";
import { countScript, FEED_SCRIPT_LIMIT } from "../../support/first-load.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";

const id = "c00000000000000000000001";
const current = (page: Page) => page.locator("[data-current=true]");
const rows = (page: Page) => page.locator("[data-entry]");
async function move(page: Page, to: number) {
  await page.keyboard.press("ArrowDown");
  await expect(rows(page).nth(to)).toHaveAttribute("data-current", "true");
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
}

// Keep this synthetic post out of other journeys' feeds. Use the same playable media as the current game.
async function waiting(page: Page, held?: Promise<void>) {
  let questions = 0;
  await page.route("**/api/feed/posts?*", async route => {
    questions++;
    const games = new URL(route.request().url()).searchParams.get("games")!.split(",");
    const source = { poster: "", files: [{ size: 240, url: await current(page).locator("video").evaluate((video: HTMLVideoElement) => video.currentSrc) }] };
    const card = (after: string, post: string) => ({
      after, key: "c." + post + "~" + after, id: "post." + post, slug: "test-orbit-hop", gameId: games[0], name: "Orbit Hop",
      oneLine: "", wide: source, upright: source, friends: { faces: [], more: 0 },
      maker: { name: "Pixel", handle: "pixel", listed: true, following: false, mine: false, photo: null },
      marks: { liked: false, saved: false, reposted: false, likes: 0, saves: 0, reposts: 0 },
      post: { id: post, kind: "clip", says: "No hits", stream: null, creator: { name: "Rosa", handle: "test-player-one", photo: null, following: false, mine: false } },
    });
    await held;
    const posts = [card(games[4]!, id), card(games[5] ?? games[4]!, id)];
    await route.fulfill({ json: { posts } });
  });
  return () => questions;
}

test("no creator script or question before moving, then one fan clip after five games", async ({ page }) => {
  await plugInPad(page);
  const questions = await waiting(page), bytes = countScript(page), scripts: Promise<string>[] = [];
  let watched = 0;
  await page.route("**/api/creators/watched", async route => {
    if (route.request().postDataJSON().posts?.[0] === id) watched++;
    await route.fulfill({ status: 204 });
  });
  page.on("response", response => {
    if (response.request().resourceType() === "script") scripts.push(response.text());
  });
  await openApp(page);
  await waitForState(current(page).locator(".clip"), "playing");
  const total = await bytes();
  console.log({ bytesWithPad: total });
  expect(total).toBeLessThan(FEED_SCRIPT_LIMIT);
  expect(questions()).toBe(0);
  expect((await Promise.all(scripts)).join("")).not.toContain("/api/creators/watched");
  await move(page, 1);
  await expect(rows(page).nth(5)).toHaveAttribute("data-id", "post." + id);
  await expect(page.locator('[data-id^="post."]')).toHaveCount(1);
  expect(questions()).toBe(1);
  for (let i = 2; i <= 4; i++) await move(page, i);
  await pressPad(page, PAD.down);
  await expect(page.locator(".info")).toHaveAttribute("data-post", id);
  await expect(page.locator(".info")).toContainText("by Pixel");
  await expect.poll(() => watched).toBe(1);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
      writeText: async (value: string) => { document.body.dataset.copied = value; },
    } });
  });
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").locator(".copy").click();
  await expect(page.locator("body")).toHaveAttribute("data-copied", new URL("/c/" + id, page.url()).href);
});

test("Enter follows the creator link and Back restores the fan clip", async ({ page }) => {
  await waiting(page);
  await openApp(page);
  await waitForState(current(page).locator(".clip"), "playing");
  await move(page, 1);
  await expect(rows(page).nth(5)).toHaveAttribute("data-id", "post." + id);
  for (let i = 2; i <= 5; i++) await move(page, i);
  const link = page.locator(".info .who a");
  const address = await link.evaluate((a: HTMLAnchorElement) => a.href);
  await link.press("Enter");
  await expect(page).toHaveURL(address);
  await page.goBack();
  await expect(page.locator(".info")).toHaveAttribute("data-post", id);
});

test("a late answer leaves the current game and the next one in place", async ({ page }) => {
  let release!: () => void;
  const questions = await waiting(page, new Promise<void>(resolve => { release = resolve; }));
  try {
    await openApp(page);
    await waitForState(current(page).locator(".clip"), "playing");
    for (let i = 1; i <= 4; i++) await move(page, i);
    await expect.poll(questions).toBe(1);
    await expect(rows(page).nth(5)).toBeAttached();
    const before = await rows(page).evaluateAll(all => all.slice(0, 6).map(row => row.getAttribute("data-entry")));
    const delivered = page.waitForResponse("**/api/feed/posts?*");
    release();
    await (await delivered).finished();
    await pageHasSettled(page);
    expect(await rows(page).evaluateAll(all => all.slice(0, 6).map(row => row.getAttribute("data-entry")))).toEqual(before);
    await expect(rows(page).nth(4)).toHaveAttribute("data-current", "true");
  } finally { release(); }
});

test("a failed posts module leaves the next game playable", async ({ page }) => {
  let blocked = false;
  await page.route("**/*.js", async route => {
    const response = await route.fetch();
    if ((await response.text()).includes("/api/feed/posts?")) {
      blocked = true;
      await route.abort();
    } else await route.fulfill({ response });
  });
  await openApp(page);
  await waitForState(current(page).locator(".clip"), "playing");
  expect(blocked).toBe(false);
  await move(page, 1);
  await expect.poll(() => blocked).toBe(true);
  await move(page, 2);
  await waitForState(current(page).locator(".clip"), "playing");
  // Other chunks of the same import can still be passing through route.fetch when the clip starts.
  await page.unrouteAll({ behavior: "wait" });
});
