import { expect, test, type Page } from "@playwright/test";
import { countScript, FEED_SCRIPT_LIMIT } from "../../support/first-load.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { LAYOUTS, openApp } from "../../support/phone.ts";
import { checkAxe } from "../inbox/check-page.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";

const id = "c00000000000000000000001";
const current = (page: Page) => page.locator("[data-current=true]");
const rows = (page: Page) => page.locator("[data-entry]");
async function move(page: Page, to: number) {
  await page.keyboard.press("ArrowDown");
  await expect(rows(page).nth(to)).toHaveAttribute("data-current", "true");
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
}

// Keep this synthetic post out of other journeys' feeds. The clip must outlast the three-second watch threshold.
async function waiting(page: Page, held?: Promise<void>, place?: "twitch" | "kick") {
  let questions = 0;
  await page.route("**/media/fan/**/*.mp4*", route =>
    route.fulfill({ path: "tests/support/maker-clip.mp4", contentType: "video/mp4" }),
  );
  await page.route("**/api/feed/posts?*", async route => {
    questions++;
    const games = new URL(route.request().url()).searchParams.get("games")!.split(",");
    const url = await current(page)
      .locator("video")
      .evaluate((video: HTMLVideoElement) => video.currentSrc || video.src);
    expect(url).not.toBe("");
    const source = (post: string) => ({ poster: "", files: [{ size: 360, url: "/media/fan/" + post + "/1/360.mp4" }] });
    const card = (after: string, post: string) => ({
      after,
      key: "c." + post + "~" + after,
      id: "post." + post,
      slug: "test-orbit-hop",
      gameId: games[0],
      name: "Orbit Hop",
      oneLine: "",
      wide: source(post),
      upright: source(post),
      friends: { faces: [], more: 0 },
      maker: { name: "Pixel", handle: "pixel", listed: true, following: false, mine: false, photo: null },
      marks: { liked: false, saved: false, reposted: false, likes: 0, saves: 0, reposts: 0 },
      post: {
        id: post,
        kind: place ? "stream" : "clip",
        says: place ? "Only on the stream card" : "No hits",
        stream: place
          ? {
              place,
              channel: "rosa",
              live: true,
              watching: 1234,
              endedAt: null,
              pages: {
                channel: "/studio/creator/streams/fake/channel?place=" + place + "&name=rosa",
                frame: place === "twitch" ? "/studio/creator/streams/fake/player?place=twitch&name=rosa" : null,
              },
            }
          : null,
        creator: { name: "Rosa", handle: "test-player-one", photo: null, following: false, mine: false },
      },
    });
    await held;
    const posts = [card(games[4]!, id), card(games[5] ?? games[4]!, id)];
    await route.fulfill({ json: { posts } });
  });
  return () => questions;
}

async function streamCard(page: Page, place: "twitch" | "kick") {
  const requests: string[] = [],
    questions = await waiting(page, undefined, place);
  let origin: string | undefined;
  page.on("request", request => {
    const url = new URL(request.url());
    if (request.isNavigationRequest()) origin ??= url.origin;
    if (
      /^https?:$/.test(url.protocol) &&
      (url.origin !== origin || url.pathname.includes("/streams/fake/") || url.pathname.includes("/creators/stream/"))
    )
      requests.push(url.pathname);
  });
  await openApp(page);
  await waitForState(current(page).locator(".clip"), "playing");
  expect(questions()).toBe(0);
  await move(page, 1);
  await expect(rows(page).nth(5)).toHaveAttribute("data-id", "post." + id);
  for (let i = 2; i <= 5; i++) await move(page, i);
  await expect(page.locator(".info")).toContainText("1.2k watching");
  await expect(page.locator(".info .live")).toHaveAccessibleName("Live now, 1.2k watching");
  await expect(page.locator(".info")).toContainText("Only on the stream card");
  expect(requests).toEqual([]);
  return requests;
}

test("Watch here asks first and covers nothing", async ({ page }) => {
  await plugInPad(page);
  const requests = await streamCard(page, "twitch");
  await page.route("**/api/creators/stream/" + id, route => route.fulfill({ json: { live: true, watching: 43 } }));
  const watch = page.getByRole("button", { name: "Watch here" }),
    dialog = page.locator("[data-stream-viewer]");
  await watch.press("Enter");
  if (page.viewportSize()!.width < 400) {
    await waitForState(dialog, "narrow");
    await expect(dialog.getByRole("link", { name: "Watch on Twitch" })).toBeVisible();
    await page.setViewportSize(LAYOUTS.sideways.viewport);
  }
  await waitForState(dialog, "ask");
  await expect(dialog).toContainText("may keep cookies");
  await expect(dialog).not.toContainText("Only on the stream card");
  expect(requests).toEqual([]);
  await dialog.getByRole("button", { name: "Watch here" }).press("Enter");
  await waitForState(dialog, "playing");
  expect(requests).toEqual(["/api/creators/stream/" + id, "/studio/creator/streams/fake/player"]);
  await expect(dialog.frameLocator("iframe").locator("script")).toHaveCount(0);
  for (const viewport of [
    { width: 568, height: 320 },
    { width: 500, height: 280 },
  ]) {
    await page.setViewportSize(viewport);
    await waitForState(dialog, "narrow");
    await expect(dialog).toHaveAttribute("data-stream", "too-narrow");
    await expect(dialog.locator("iframe")).toHaveCount(0);
    await expect(dialog.getByRole("link", { name: "Watch on Twitch" })).toBeInViewport();
    await expect(dialog.getByRole("status")).toBeInViewport();
    expect(await dialog.evaluate(el => el.scrollHeight - innerHeight)).toBeLessThanOrEqual(1);
  }
  for (const viewport of [
    LAYOUTS.phone.viewport,
    { width: 640, height: 360 },
    { width: 400, height: 720 },
    LAYOUTS.tablet.viewport,
    LAYOUTS.sideways.viewport,
    LAYOUTS.computer.viewport,
  ]) {
    await page.setViewportSize(viewport);
    if (viewport.width < 400) {
      await waitForState(dialog, "narrow");
      await expect(dialog.locator("iframe")).toHaveCount(0);
      continue;
    }
    await waitForState(dialog, "playing");
    await pageHasSettled(page);
    expect(
      await dialog.locator("iframe").evaluate(frame => {
        const box = frame.getBoundingClientRect();
        if (
          box.width < 400 ||
          box.height < 300 ||
          box.left < 0 ||
          box.right > innerWidth ||
          box.top < 0 ||
          box.bottom > innerHeight
        )
          return false;
        for (const x of [box.left + 1, box.x + box.width / 2, box.right - 1])
          for (const y of [box.top + 1, box.y + box.height / 2, box.bottom - 1])
            if (document.elementFromPoint(x, y) !== frame) return false;
        return true;
      }),
    ).toBe(true);
    await checkAxe(page);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(watch).toBeFocused();
  await watch.press("Enter");
  await waitForState(dialog, "playing");
  await dialog.locator("iframe").focus();
  await expect(dialog.locator("iframe")).toBeFocused();
  await pressPad(page, PAD.b);
  await expect(dialog).toHaveCount(0);
  await expect(current(page)).toHaveAttribute("data-id", "post." + id);
});

test("a stream that ends says so, and a failed check can be retried", async ({ page }) => {
  await page.clock.install();
  await streamCard(page, "twitch");
  await page.setViewportSize(LAYOUTS.tablet.viewport);
  await pageHasSettled(page);
  await expect(current(page)).toHaveAttribute("data-id", "post." + id);
  let checks = 0;
  await page.route("**/api/creators/stream/" + id, route => {
    checks++;
    if (checks === 1) return route.fulfill({ status: 503 });
    if (checks === 2) return route.fulfill({ json: { live: true, watching: 8 } });
    return route.fulfill({ json: { live: false, watching: null } });
  });
  await page.getByRole("button", { name: "Watch here" }).click();
  const dialog = page.locator("[data-stream-viewer]");
  await waitForState(dialog, "ask");
  await dialog.getByRole("button", { name: "Watch here" }).click();
  await waitForState(dialog, "down");
  await dialog.getByRole("button", { name: "Try again" }).click();
  await waitForState(dialog, "playing");
  await expect(dialog).toContainText("8 watching");
  await page.clock.fastForward(60_000);
  await waitForState(dialog, "ended");
  expect(checks).toBe(3);
  await expect(dialog).toContainText("Rosa's stream ended");
  await expect(dialog.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveCount(0);
});

test("Kick opens only its local channel, never a player", async ({ page }) => {
  await streamCard(page, "kick");
  const link = page.getByRole("link", { name: "Watch on Kick" });
  await expect(link).toHaveAttribute("rel", /noreferrer/);
  const popup = page.waitForEvent("popup");
  await link.click();
  const channel = await popup;
  await waitForState(channel.locator("html"), "live");
  await expect(channel.locator("script, iframe")).toHaveCount(0);
  await expect(channel.locator("main")).toContainText("Kick");
  await channel.close();
  await expect(page.locator("[data-stream-viewer]")).toHaveCount(0);
});

test("no creator script or question before moving, then one fan clip after five games", async ({ page }) => {
  await plugInPad(page);
  const questions = await waiting(page),
    bytes = countScript(page),
    scripts: Promise<string>[] = [];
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
  await waitForState(current(page).locator(".clip"), "playing");
  await expect.poll(() => watched).toBe(1);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").locator(".copy").click();
  await expect(page.locator("body")).toHaveAttribute("data-copied", new URL("/c/" + id, page.url()).href);
});

test("Back restores the stream card without its old title or audience", async ({ page }) => {
  await streamCard(page, "twitch");
  const link = page.locator(".info .who a");
  const address = await link.evaluate((a: HTMLAnchorElement) => a.href);
  await link.press("Enter");
  await expect(page).toHaveURL(address);
  await page.goBack();
  const info = page.locator(".info");
  await expect(info).toHaveAttribute("data-post", id);
  await expect(info).not.toContainText("Only on the stream card");
  await expect(info).not.toContainText("1.2k watching");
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
  // The page gives up on the answer after its wait budget, which a slow machine can need for the four moves alone.
  await page.addInitScript(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = ms => timeout(ms * 6);
  });
  let release!: () => void;
  const questions = await waiting(
    page,
    new Promise<void>(resolve => {
      release = resolve;
    }),
  );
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
    expect(await rows(page).evaluateAll(all => all.slice(0, 6).map(row => row.getAttribute("data-entry")))).toEqual(
      before,
    );
    await expect(rows(page).nth(4)).toHaveAttribute("data-current", "true");
  } finally {
    release();
  }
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
