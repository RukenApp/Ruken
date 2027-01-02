import { selectClip } from "../support/feed-actions.ts";
import { expect, test, type Page } from "@playwright/test";
import { layoutProblems, viewportProblems } from "../support/layout.ts";
import { openApp, pageRoot, presetConsent, tabKey } from "../support/phone.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { lookAgain, movesHaveEnded, waitForState } from "../support/wait.ts";

type Box = { x: number; y: number; width: number; height: number };
const feed = (page: Page) => page.locator("[data-feed]");
const current = (page: Page) => page.locator("[data-current=true]");
/** The menu's places are links, so they can open in a new tab. Everything else that is pressed here is a button. */
const PLACES = ["Feed", "Studio", "Inbox", "You"];
const button = (page: Page, name: string) =>
  page.getByRole(PLACES.includes(name) ? "link" : "button", { name, exact: true });
async function countedButton(page: Page, name: string) {
  const count = await page.locator(`[data-action="${name.toLowerCase()}"] .count`).innerText();
  return button(page, name + " " + count);
}
async function ready(page: Page, path = "/feed") {
  await openApp(page, path);
  if (path.startsWith("/g/")) await button(page, "Back").click();
  await waitForState(current(page).locator(".clip"), "playing");
}
async function step(page: Page, by: string) {
  const before = await current(page).getAttribute("data-id");
  await page.keyboard.press(by);
  await expect(current(page)).not.toHaveAttribute("data-id", before!);
  await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
  await waitForState(current(page).locator(".clip"), "playing");
}

test("Fresh redirects, plays muted and fits the viewport with one row of tabs", async ({ page, request }) => {
  const clip = current(page).locator(".clip");
  const video = clip.locator("video");
  const backdrop = clip.locator("img.backdrop");
  async function expectFit(fit: "cover" | "contain") {
    await expect(video).toHaveCSS("object-fit", fit);
    if (fit === "contain") {
      await expect(clip).toContainClass("contained");
      await expect(backdrop).toBeVisible();
      await expect(backdrop).toHaveCSS("filter", /blur/);
      await expect(backdrop).toHaveAttribute("src", (await video.getAttribute("poster"))!);
    } else {
      await expect(clip).not.toContainClass("contained");
      await expect(backdrop).toHaveCount(0);
    }
  }

  expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
  await ready(page);
  await expect(page).toHaveURL(/\/feed$/);
  await expect(feed(page)).toHaveAttribute("data-sound-cue", "on");
  await expect(video).toHaveJSProperty("muted", true);
  const contained = await clip.evaluate(node => node.classList.contains("contained"));
  await expectFit(contained ? "contain" : "cover");
  await waitForState(page.locator("[data-id]").nth(1).locator(".clip"), "ready");
  await page.evaluate(() => document.fonts.ready);
  expect(await layoutProblems(page)).toEqual([]);
  const tabs = await page
    .getByRole("tab")
    .evaluateAll(nodes => nodes.map(n => [n.getBoundingClientRect().top, n.scrollWidth <= n.clientWidth]));
  expect(tabs).toHaveLength(3);
  expect(new Set(tabs.map(t => t[0])).size).toBe(1);
  expect(tabs.every(t => t[1])).toBeTruthy();
  const { width, height } = page.viewportSize()!;
  if (height <= 500 && width > height) {
    const nav = (await page.locator("nav.menu").boundingBox())!;
    const row = (await page.getByRole("tablist").boundingBox())!;
    expect(nav.y + nav.height / 2).toBe(row.y + row.height / 2);
  }
  await page.mouse.click(170, 160);
  await expect(page.locator("[data-game-page=ready]")).toBeVisible();
  await button(page, "Back").click();
  await waitForState(clip, "playing");
  await expect(video).toHaveJSProperty("paused", false);

  // Fresh changes order daily. Open known games to exercise both fits on every layout.
  await ready(page, "/g/test-orbit-hop");
  await expect(current(page)).toHaveAttribute("data-slug", "test-orbit-hop");
  await expectFit("cover");
  const otherShape = width > height ? "test-mossy-maze" : "test-tide-racer";
  await ready(page, `/g/${otherShape}`);
  await expect(current(page)).toHaveAttribute("data-slug", otherShape);
  await expectFit("contain");
});
test("sound follows one active clip and a reload is muted", async ({ page }) => {
  await ready(page);
  await button(page, "Turn sound on").click();
  await expect(feed(page)).toHaveAttribute("data-sound-cue", "off");
  await step(page, "ArrowDown");
  await expect(current(page).locator("video")).toHaveJSProperty("muted", false);
  expect(await page.locator("video").evaluateAll(v => v.filter(x => !(x as HTMLVideoElement).paused).length)).toBe(1);
  expect(await page.locator("video").count()).toBeLessThanOrEqual(3);
  await page.keyboard.press("m");
  await expect(current(page).locator("video")).toHaveJSProperty("muted", true);
  await step(page, "PageUp");
  await page.reload();
  await waitForState(current(page).locator(".clip"), "playing");
  await expect(current(page).locator("video")).toHaveJSProperty("muted", true);
});
test("the gamepad and sideways swipes switch tabs and retain Fresh", async ({ page }) => {
  await plugInPad(page);
  await ready(page);
  await pressPad(page, PAD.down);
  await expect(page.locator("[data-id]").nth(1)).toHaveAttribute("data-current", "true");
  const id = await current(page).getAttribute("data-id");
  await pressPad(page, PAD.rb);
  await expect(page.getByText("Sign in to see makers you follow")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new WheelEvent("wheel", { deltaX: 100 })));
  await expect(page.getByText("Sign in to see games friends send")).toBeVisible();
  await pressPad(page, PAD.lb);
  await expect(page).toHaveURL(/feed\/followed$/);
  await pressPad(page, PAD.lb);
  await expect(current(page)).toHaveAttribute("data-id", id!);
  await expect(button(page, "Gamepad help")).toBeVisible();
});
test("every signed-out action asks first and both account destinations return to the feed", async ({ page }) => {
  const missing: string[] = [];
  page.on("response", r => {
    if (r.status() === 404) missing.push(r.url());
  });
  await ready(page);
  await selectClip(page, "test-orbit-hop");
  for (const name of [
    "Play",
    "Follow",
    "Like",
    "Save",
    "Repost",
    page.viewportSize()?.width === 360 ? "More" : "Settings · More or less like this",
    "Inbox",
    "You",
  ]) {
    const control = ["Like", "Save", "Repost"].includes(name) ? await countedButton(page, name) : button(page, name);
    await control.click();
    await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  for (const [tab, action, title] of [
    ["Followed", "Sign in", "Sign in to see makers you follow"],
    ["Your turn", "Make an account", "Sign in to see games friends send"],
  ] as const) {
    await page.getByRole("tab", { name: tab }).click();
    // Both tabs have these buttons, so wait for this tab's page: a press while it loads can land on the last one's.
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await button(page, action).click();
    await waitForState(page.locator("[data-sheet]"), "blank");
    await button(page, "Close").click();
    await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
    await waitForState(feed(page), "ready");
  }
  expect(missing).toEqual([]);
});
test("Share copies the game link, opens More ways and QR, and asks before sending", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: () => (document.body.dataset.native = "yes") });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await ready(page, "/g/test-orbit-hop");
  await button(page, "Share").focus();
  await page.keyboard.press("Enter");
  await button(page, "Copy link").click();
  await expect(button(page, "Copied")).toBeVisible();
  await expect(button(page, "Copied")).toHaveCSS("background-color", "rgb(31, 107, 79)");
  expect(await page.locator("body").getAttribute("data-copied")).toBe(page.url());
  await button(page, "More ways").click();
  await expect(page.locator(".way[data-app] .mark")).toHaveText(["T", "@", "W", "D", "f", "X", "R"]);
  // Each step comes in moving, and a press that lands on a moving button can do nothing.
  await movesHaveEnded(page);
  await button(page, "QR code").click();
  await expect(page.locator("dialog .copy")).toHaveCount(0);
  await expect(page.locator("figure.qr svg path")).toHaveAttribute("d", /^M/);
  await movesHaveEnded(page);
  await button(page, "Back").click();
  await expect(page.getByRole("dialog", { name: "More ways" })).toBeVisible();
  await movesHaveEnded(page);
  await button(page, "Back").click();
  await button(page, "Sign in to send it to friends").click();
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Share")).toBeFocused();
  await expect(page.locator("body")).not.toHaveAttribute("data-native", "yes");
});
test("Search opens the shared game first and swiping keeps its address", async ({ page, request }) => {
  await ready(page);
  await button(page, "Search").click();
  await page.getByRole("searchbox").fill("orbit");
  await page.getByRole("link", { name: /Test Orbit Hop/ }).click();
  await waitForState(page.locator("[data-game-page]"), "ready");
  await button(page, "Back").click();
  await expect(current(page)).toHaveAttribute("data-slug", "test-orbit-hop");
  const box = page.viewportSize()!;
  await expect(current(page).locator("video")).toHaveAttribute("src", box.width < box.height ? /upright-/ : /wide-/);
  await step(page, "PageDown");
  await expect(page).toHaveURL(/\/g\/test-orbit-hop$/);
  for (const slug of ["test-night", "missing"]) expect((await request.get("/g/" + slug)).status()).toBe(404);
});
test("failed clips keep Play and retry one size smaller or skip", async ({ page }) => {
  await page.route("**/360.mp4", r => r.abort());
  await openApp(page, "/g/test-orbit-hop");
  await button(page, "Back").click();
  await waitForState(current(page).locator(".clip"), "failed");
  await expect(button(page, "Play")).toBeVisible();
  await expect(page.getByText("Test Maker Pixel", { exact: true })).toBeVisible();
  await button(page, "Try again").click();
  await expect(current(page).locator("video")).toHaveAttribute("src", /240.mp4$/);
  await waitForState(current(page).locator(".clip"), "playing");
  await page.reload();
  await waitForState(pageRoot(page), "ready");
  await button(page, "Back").click();
  await waitForState(current(page).locator(".clip"), "failed");
  await button(page, "Next game").click();
  await expect(current(page)).not.toHaveAttribute("data-slug", "test-orbit-hop");
});

test("keys keep the control slot, shortcuts and desktop step buttons work", async ({ page }) => {
  await ready(page, "/g/test-orbit-hop");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Play")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(await countedButton(page, "Like")).toBeFocused();
  await step(page, "ArrowDown");
  await expect(await countedButton(page, "Like")).toBeFocused();
  await page.keyboard.press("r");
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await page.keyboard.press("Escape");
  if (page.viewportSize()?.width === 1440) {
    await button(page, "Previous clip").click();
    await expect(page.locator("[data-id]").first()).toHaveAttribute("data-current", "true");
    await expect(page.locator("[data-moving]")).toHaveAttribute("data-moving", "no");
    await button(page, "Next clip").click();
    await expect(page.locator("[data-id]").nth(1)).toHaveAttribute("data-current", "true");
  }
  const slug = await current(page).getAttribute("data-slug");
  await page.keyboard.press("i");
  await expect(page).toHaveURL("/g/" + slug);
});
test("Tab or gamepad right pressed while a clip slides in does not bring the old clip back", async ({ page }) => {
  await plugInPad(page);
  await ready(page);
  const moving = page.locator("[data-moving]");
  const entries = page.locator("[data-entry]");
  const next = [() => page.keyboard.press(tabKey(page)), () => pressPad(page, PAD.right)];
  for (const [i, press] of next.entries()) {
    await page.locator(".info .play").focus();
    await page.keyboard.press("ArrowDown");
    await expect(moving).toHaveAttribute("data-moving", "yes");
    await press();
    await expect(moving).toHaveAttribute("data-moving", "no");
    await expect(entries.nth(i + 1)).toHaveAttribute("data-current", "true");
  }
});
test("the rail serves real byte ranges and the open ranker reports health", async ({ page, request }) => {
  await ready(page);
  const src = await current(page).locator("video").getAttribute("src");
  const range = await request.get(src!, { headers: { Range: "bytes=0-1" } });
  expect(range.status()).toBe(206);
  expect((await range.body()).length).toBe(2);
  expect((await request.get("/media/clips/unknown/original.mp4")).status()).toBe(404);
  const health = await request.get("/healthz/feed");
  expect(health.ok()).toBeTruthy();
  expect(await health.text()).toContain("open");
});

test("the gamepad chooses Play first, closes the card and moves to Studio", async ({ page }) => {
  await plugInPad(page);
  await ready(page, "/g/test-orbit-hop");
  await pressPad(page, PAD.a);
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(button(page, "Play")).toBeFocused();
  await pressPad(page, PAD.rt);
  // A computer's menu has Search between Feed and Studio.
  if (await page.locator("nav.menu").getByRole("button", { name: "Search" }).isVisible()) {
    await expect(button(page, "Search")).toBeFocused();
    await pressPad(page, PAD.rt);
  }
  await expect(button(page, "Studio")).toBeFocused();
  await pressPad(page, PAD.a);
  await waitForState(page.locator("#home"), "signed-out");
  await expect(button(page, "Add a game")).toBeVisible();
});
test("tabs wait for Enter and search replacements leave Back inside Ruken", async ({ page }) => {
  await ready(page);
  await page.getByRole("tab", { name: "Fresh" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Followed" })).toBeFocused();
  await expect(page).toHaveURL("/feed");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/feed/followed");
  await page.goto("data:text/html,Outside");
  await openApp(page, "/search");
  await page.getByRole("searchbox").fill("orbit");
  await expect(page.getByRole("link", { name: /Test Orbit Hop/ })).toBeVisible();
  await button(page, "Back").click();
  await expect(page).toHaveURL("/feed");
});
test("feed, account cards and search controls have no missing destination", async ({ page }) => {
  const missing: string[] = [];
  page.on("response", r => {
    if (r.status() === 404) missing.push(r.url());
  });
  await ready(page, "/g/test-tide-racer");
  await button(page, "Feed").click();
  await expect(page).toHaveURL("/feed");
  // The address changes just before the page does, and the game's page has a feed of its own, opened at the game.
  await expect(current(page)).not.toHaveAttribute("data-slug", "test-tide-racer");
  await selectClip(page, "test-orbit-hop");
  await button(page, "Play").click();
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fplay%2F/);
  await waitForState(page.locator('[data-sheet="signin"]'), "blank");
  await button(page, "Close").click();
  await button(page, "Share").click();
  await button(page, "Sign in to send it to friends").click();
  await button(page, "Make an account").click();
  await expect(page).toHaveURL("/sign-up?next=%2Ffeed");
  await waitForState(page.locator('[data-sheet="signup"]'), "blank");
  await button(page, "Close").click();
  await button(page, "Search").click();
  await page.getByRole("searchbox").fill("pixel");
  await button(page, "Follow").click();
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fsearch/);
  await waitForState(page.locator('[data-sheet="signin"]'), "blank");
  await button(page, "Close").click();
  await waitForState(current(page).locator(".clip"), "playing");
  expect(missing).toEqual([]);
});

async function ring(page: Page, shown: boolean) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const active = document.activeElement!;
        return [active.matches(":focus-visible"), getComputedStyle(active).outlineStyle !== "none"];
      }),
    )
    .toEqual([shown, shown]);
}

test("keyboard and gamepad reach feed controls with rings while pointer clicks and scrolling stay clear", async ({
  page,
}) => {
  await plugInPad(page);
  await ready(page);
  await page.keyboard.press(tabKey(page));
  await ring(page, true);
  // A computer's menu starts with Ruken, a link to Home.
  const stops = page.locator("[data-feed] :is(button, a):visible:not([tabindex='-1'])");
  const total = await stops.count();
  for (let i = 0; i < total; i++) {
    if (i) await page.keyboard.press(tabKey(page));
    await expect(stops.nth(i)).toBeFocused();
    await ring(page, true);
  }
  await selectClip(page, "test-orbit-hop");
  await button(page, "Play").focus();
  await page.keyboard.press("ArrowRight");
  await expect(await countedButton(page, "Like")).toBeFocused();
  await ring(page, true);
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Play")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".info h1 a")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(button(page, "Follow")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".info").getByRole("link", { name: "Test Maker Pixel" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  // Before the first of a clip's buttons comes Search, or the end of the menu where Search is in it.
  const inMenu = await page.locator("nav.menu").getByRole("button", { name: "Search" }).isVisible();
  await expect(button(page, inMenu ? "You" : "Search")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tablist").locator(":focus")).toHaveCount(0);
  await button(page, "Turn sound on").click();
  await ring(page, false);
  const orbit = await current(page).getAttribute("data-entry");
  await expect(current(page).locator("+ [data-entry]")).toBeAttached();
  await page.locator("[data-moving]").evaluate(el => el.scrollBy({ top: el.clientHeight, behavior: "instant" }));
  await expect(current(page)).not.toHaveAttribute("data-entry", orbit!);
  await ring(page, false);
  await pressPad(page, PAD.up);
  await expect(current(page)).toHaveAttribute("data-entry", orbit!);
  await expect(button(page, "Play")).toBeFocused();
  await ring(page, true);
  await pressPad(page, PAD.right);
  await expect(await countedButton(page, "Like")).toBeFocused();
  await ring(page, true);
  await pressPad(page, PAD.left);
  await expect(button(page, "Play")).toBeFocused();
  await ring(page, true);
  const play = await stops.evaluateAll(els => els.findIndex(el => el === document.activeElement));
  for (let i = play - 1; i >= 0; i--) {
    await pressPad(page, PAD.left);
    await expect(stops.nth(i)).toBeFocused();
    await ring(page, true);
  }
  const padStops = await stops.count();
  for (let i = 1; i < padStops; i++) {
    await pressPad(page, PAD.right);
    await expect(stops.nth(i)).toBeFocused();
    await ring(page, true);
  }
  // The last place holds no clip only while the next page doesn't come.
  await page.route("**/api/feed?*", route => route.fulfill({ status: 500 }));
  await page.locator("[data-moving]").evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
  await waitForState(feed(page), "moreFailed");
  const primary = button(page, "Play").or(button(page, "Wishlist"));
  await page.keyboard.press("ArrowUp");
  await expect(primary).toBeFocused();
  await ring(page, true);
  await page.keyboard.press("ArrowRight");
  await expect(await countedButton(page, "Like")).toBeFocused();
  await current(page).locator("video").dispatchEvent("error");
  await waitForState(current(page).locator(".clip"), "failed");
  await expect(primary).toBeFocused();
  await ring(page, true);
});

test("feed controls fit short portraits and landscape tablets with browser bars", async ({ page }) => {
  await ready(page);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1024, 640],
    [1080, 660],
    [1133, 590],
    [1024, 768],
    [768, 560],
    [844, 390],
    [1440, 900],
    [360, 640],
    [820, 1180],
    [640, 680],
    [601, 640],
    [600, 501],
    [601, 609],
    [768, 801],
    [667, 375],
    [1100, 600],
    [1133, 650],
    [1024, 520],
    [360, 540],
    [844, 320],
    [667, 300],
  ] as const) {
    await test.step(`${width}x${height}`, async () => {
      await page.setViewportSize({ width, height });
      expect(await layoutProblems(page)).toEqual([]);
      expect(await viewportProblems(page)).toEqual([]);
      const desktop = width >= 1100 && height >= 600;
      const sideways = width > height && height <= 500;
      const upright = width <= height && width <= 600;
      const tablet = !desktop && !sideways && !upright;
      // The menu moves to the page's other end when it moves to the screen's, so it can be on its way, Search with it.
      let nav!: Box, search!: Box;
      await lookAgain(async () => {
        const boxes = [await page.locator("nav.menu").boundingBox(), await button(page, "Search").boundingBox()];
        expect(boxes).not.toContain(null);
        [nav, search] = boxes as [Box, Box];
        expect(nav.y < height / 2).toBe(desktop || sideways);
      });
      const tabs = (await page.getByRole("tablist").boundingBox())!;
      const info = (await page.locator(".info").boundingBox())!;
      const rail = (await page.locator(".rail").boundingBox())!;
      const labels = await page
        .getByRole("tab")
        .evaluateAll(els => els.map(el => [el.getBoundingClientRect().top, el.scrollWidth <= el.clientWidth]));
      expect(labels).toHaveLength(3);
      expect(new Set(labels.map(([top]) => top)).size).toBe(1);
      expect(labels.every(([, fits]) => fits)).toBe(true);
      await expect(page.locator("header .wordmark")).toBeVisible({ visible: tablet });
      await expect(page.locator("nav .wordmark")).toBeVisible({ visible: desktop });
      await expect(page.locator(".rail")).toHaveCSS("flex-direction", desktop || sideways ? "row" : "column");
      await expect(page.locator(".rail button:visible")).toHaveCount(upright ? 5 : 6);
      await expect(page.locator(".info p")).toBeVisible({ visible: !sideways });
      await expect(page.locator(".steps")).toBeVisible({ visible: desktop });
      expect(info.x + info.width).toBeLessThanOrEqual(rail.x);
      if (desktop) expect(search.x + search.width).toBeLessThanOrEqual(nav.x + nav.width);
      else expect(tabs.x + tabs.width).toBeLessThanOrEqual(search.x);
      if (!sideways || width >= 768) expect(Math.abs(tabs.x + tabs.width / 2 - width / 2)).toBeLessThan(1);
      if (desktop || sideways) {
        expect(nav.y).toBeLessThan(height / 4);
        expect(nav.x + nav.width).toBeLessThanOrEqual(tabs.x);
        if (desktop) {
          expect(nav.height).toBeGreaterThan(nav.width);
          expect(nav.x + nav.width).toBeLessThanOrEqual(info.x);
        } else {
          expect(nav.height).toBe(56);
          expect(nav.y + nav.height / 2).toBe(tabs.y + tabs.height / 2);
        }
      } else {
        expect(nav.x + nav.width / 2).toBeCloseTo(width / 2);
        expect(nav.y + nav.height).toBeLessThanOrEqual(height);
        expect(nav.y).toBeGreaterThan(height * 0.75);
        expect(info.y + info.height).toBeLessThanOrEqual(nav.y);
        expect(search.y + search.height).toBeLessThanOrEqual(rail.y);
        if (tablet) {
          const mark = (await page.locator("header .wordmark").boundingBox())!;
          expect(mark.x).toBeGreaterThanOrEqual(0);
          expect(mark.x + mark.width).toBeLessThanOrEqual(tabs.x);
          expect(rail.x).toBeGreaterThanOrEqual(nav.x + nav.width);
          await expect(page.locator(".rail")).toContainText("Settings");
        }
      }
    });
  }
});

test("Fresh prefetches across rounds without moving or replacing earlier clips", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  let pages = 0;
  page.on("response", response => {
    if (response.ok() && new URL(response.url()).pathname === "/api/feed") pages++;
  });
  await ready(page);
  const entries = page.locator("[data-entry]");
  const keys = () => entries.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-entry")));
  let before = await keys();
  // Round zero has every seed exactly once. Other journeys can publish games alongside them.
  const slugs = await entries.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-slug")));
  expect(slugs.filter(slug => slug?.startsWith("test-")).sort()).toEqual([
    "test-bloom",
    "test-drift",
    "test-mossy-maze",
    "test-orbit-hop",
    "test-soon",
    "test-tide-racer",
  ]);
  expect(new Set(slugs).size).toBe(before.length);
  expect(pages).toBe(0);
  // Later pages fill whole rounds. Walk to the second prefetch even with a larger first round.
  let last = before.length - 1;
  for (let i = 1; i <= last; i++) {
    await step(page, "ArrowDown");
    if (i === before.length - 2) await expect(entries.nth(before.length)).toBeAttached();
    await expect(entries.nth(i)).toHaveAttribute("data-current", "true");
    await waitForState(feed(page), "ready");
    const after = await keys();
    expect(after.slice(0, before.length)).toEqual(before);
    expect(new Set(after).size).toBe(after.length);
    if (after.length > before.length && pages === 1) last = after.length - 1;
    before = after;
    expect(await page.locator("video").count()).toBeLessThanOrEqual(3);
    await expect(page.getByText("That's all for now")).toHaveCount(0);
  }
  expect(pages).toBeGreaterThanOrEqual(2);
  const ids = await entries.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-id")));
  expect(ids.some((id, i) => id === ids[i - 1])).toBe(false);
});

test("dismissing the sign-in card by pointer leaves no ring on You", async ({ page, hasTouch }) => {
  await ready(page);
  const press = (name: string) => (hasTouch ? button(page, name).tap() : button(page, name).click());
  await press("You");
  await expect(page.getByRole("dialog", { name: "Sign in first" })).toBeVisible();
  await press("Close");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await ring(page, false);
  await expect(button(page, "You")).toHaveCSS("outline-style", "none");
});

test("a slow downlink limits the first clip before a download has been measured", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { downlink: 0.1 } }));
  await ready(page, "/g/test-orbit-hop");
  await expect(current(page).locator("video")).toHaveAttribute("src", /240.mp4$/);
});

test("Back to Followed after Search still loads Fresh", async ({ page }) => {
  await openApp(page, "/feed/followed");
  await button(page, "Search").click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/feed/followed");
  await page.getByRole("tab", { name: "Fresh" }).click();
  await expect(page).toHaveURL("/feed");
  await waitForState(current(page).locator(".clip"), "playing");
});

test("Back during route resolution reveals the shared game instead of Fresh", async ({ page }) => {
  const release = Promise.withResolvers<void>();
  const lookup = "**/g/test-orbit-hop/__route.js";
  const requested = page.waitForRequest(lookup);
  await page.route(lookup, async route => {
    await release.promise;
    await route.continue();
  });
  await presetConsent(page);
  await page.goto("/g/test-orbit-hop", { waitUntil: "domcontentloaded" });
  await waitForState(pageRoot(page), "ready");
  await requested;
  try {
    await button(page, "Back").click({ noWaitAfter: true });
  } finally {
    release.resolve();
  }
  await waitForState(current(page).locator(".clip"), "playing");
  await expect(page).toHaveURL("/g/test-orbit-hop");
  await expect(current(page)).toHaveAttribute("data-slug", "test-orbit-hop");
});

test("Back restores the visible clip after swiping through a shared game feed", async ({ page }) => {
  await ready(page, "/g/test-orbit-hop");
  await step(page, "PageDown");
  const entry = await current(page).getAttribute("data-entry");
  await button(page, "Search").click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/g/test-orbit-hop");
  await waitForState(current(page).locator(".clip"), "playing");
  await expect(current(page)).toHaveAttribute("data-entry", entry!);
  await expect
    .poll(() =>
      current(page).evaluate(clip => {
        const pager = clip.parentElement!;
        return pager.scrollTop / pager.clientHeight;
      }),
    )
    .toBeCloseTo(1);
  await expect(current(page)).toBeInViewport({ ratio: 0.99 });
});

test("the feed's first clip has its picture before any script comes, and no style sheet holds the page up", async ({
  browser,
}, info) => {
  const { baseURL, viewport } = info.project.use;
  const context = await browser.newContext({ baseURL: baseURL!, viewport: viewport!, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    const sheets: string[] = [];
    page.on("request", request => {
      if (request.resourceType() === "stylesheet") sheets.push(request.url());
    });
    await page.goto("/feed");
    const picture = page.locator("[data-current=true] picture img");
    await expect(picture).toHaveAttribute("fetchpriority", "high");
    await expect(picture).toHaveJSProperty("complete", true);
    expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(sheets).toEqual([]);
  } finally {
    await context.close();
  }
});
