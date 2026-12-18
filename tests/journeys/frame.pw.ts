// The app's frame (spec slice 1, criteria 3, 4 and 13; reference: Game Pass, as the feed-a-reels.html frame): the
// first screen at every layout, its fit measured from boxes, keys and the stand-in gamepad reaching every control,
// fonts from the app's own address, the first load's script budget, and a page closed while it loads.
import { expect, test } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { words } from "../../src/lib/words/en.ts";
import { layoutProblems, viewportProblems } from "../support/layout.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { pageHasSettled } from "../support/wait.ts";

test("the frame redirects to Fresh with the top row, tabs and menu", async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByRole("tablist")).toBeVisible();
  await expect(page.getByRole("tab",{name:words.feed.tabs.fresh})).toHaveAttribute("aria-selected","true");
  const menu = page.getByRole("navigation", { name: words.menu.label });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("button", { name: words.menu.feed })).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle(words.wordmark.name);
});

test("nothing spills past the screen and no two controls overlap", async ({ page }) => {
  await openApp(page);
  expect(await layoutProblems(page)).toEqual([]);
  await page.setViewportSize({ width: 1024, height: 640 });
  await openApp(page, "/sign-in");
  await pageHasSettled(page, "[data-sheet=signin]");
  expect(await layoutProblems(page)).toEqual([]);
  expect(await viewportProblems(page)).toEqual([]);
});

test("Tab reaches every control and the ring shows only for keyboard focus", async ({ page }) => {
  await openApp(page, "/sign-in");
  await pageHasSettled(page, "[data-sheet=signin]");
  const reached: string[] = [];
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press(tabKey(page));
    const focused = await page.evaluate(() => {
      const el = document.activeElement;
      if (!(el instanceof HTMLElement) || el === document.body) return null;
      return {
        name: el.id || el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName,
        ring: el.matches(":focus-visible") && [el, el.parentElement].some(node => node && getComputedStyle(node).outlineStyle !== "none"),
      };
    });
    if (focused === null || reached.includes(focused.name)) break;
    expect(focused.ring, `the ring shows on "${focused.name}"`).toBe(true);
    reached.push(focused.name);
  }
  const shown = await page.locator("dialog[open] :is(button, input, a[href]):enabled:visible").evaluateAll((all) =>
    all.map((el) => el.id || el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName),
  );
  expect(reached.sort()).toEqual(shown.sort());

  // A press with the pointer shows no ring.
  await page.getByRole("button", { name: words.language.button }).click();
  const ringAfterClick = await page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLElement && el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none";
  });
  expect(ringAfterClick).toBe(false);
});

test("the stand-in gamepad reaches every control", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, "/sign-in");
  await pageHasSettled(page, "[data-sheet=signin]");
  await padReachesEverything(page);
  const keyboard = page.getByRole("group", { name: words.keyboard.label });
  for (const [selector, layout] of [["input[type=tel]", "numbers"], ["input[type=password]", "letters"]] as const) {
    const field = page.locator("[data-sheet=signin] " + selector);
    await field.focus();
    await pressPad(page, PAD.a);
    await expect(keyboard).toHaveAttribute("data-state", layout);
    await pressPad(page, PAD.a);
    await expect(field).toHaveValue(/^.$/);
    await pressPad(page, PAD.b);
    await expect(field).toBeFocused();
  }
});

test("the gamepad's middle button and Gamepad help open the help card, and B or Close shuts it", async ({ page }) => {
  await plugInPad(page);
  await openApp(page, "/missing");
  // The pad is read by the page's script, so a press before it has started is not seen.
  await pageHasSettled(page);
  const card = page.getByRole("dialog", { name: words.pad.helpTitle });
  const focusedName = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLElement && el !== document.body ? (el.getAttribute("aria-label") ?? el.innerText.trim()) : null;
    });

  // A first press puts the ring on the page; the middle button opens the card, and B shuts it with the ring back.
  await pressPad(page, PAD.right);
  const before = await focusedName();
  await expect(page.locator("main [data-pad-first]")).toBeFocused();
  await pressPad(page, PAD.home);
  await expect(card).toBeVisible();
  await expect(card.getByText(words.pad.jobs.scroll, { exact: true })).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(card).toBeHidden();
  await expect.poll(focusedName).toBe(before);

  // The Gamepad help button in the top row, pressed with A, opens it too; Close shuts it and the ring goes back there.
  const help = page.getByRole("button", { name: words.pad.help });
  await expect(help).toBeVisible();
  await page.getByRole("button", { name: words.language.button }).focus();
  await pressPad(page, PAD.left);
  await expect(help).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(card).toBeVisible();
  // A tap or a click puts the pad away, and Gamepad help with it, so the pad presses Close too.
  await card.getByRole("button", { name: words.common.close }).focus();
  await pressPad(page, PAD.a);
  await expect(card).toBeHidden();
  await expect(help).toBeFocused();
  await pressPad(page, PAD.home);
  await expect(card).toBeVisible();
  expect(await card.locator(".top").evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))).toBeLessThan(60);
  const close = card.getByRole("button", { name: words.common.close });
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await close.tap();
  else await close.click();
  await expect(card).toBeHidden();
});

test("a page closed while it loads opens ready next time", async ({ context }) => {
  const leaving = await context.newPage();
  await leaving.goto("/", { waitUntil: "commit" });
  await leaving.close();
  const page = await context.newPage();
  await openApp(page);
  await expect(pageRoot(page)).toHaveAttribute("data-state", "ready");
});

test("fonts come from the app's own address", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await openApp(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const origin = new URL(baseURL ?? "").origin;
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.filter((url) => new URL(url).origin !== origin)).toEqual([]);
});

test("the app's own script on first load is under 150 KB compressed", async ({ page, baseURL }) => {
  const scripts: Promise<number>[] = [];
  const origin = new URL(baseURL ?? "").origin;
  page.on("response", (response) => {
    if (response.request().resourceType() === "script" && new URL(response.url()).origin === origin)
      scripts.push(response.body().then((body) => gzipSync(body).length));
  });
  await openApp(page);
  const total = (await Promise.all(scripts)).reduce((sum, size) => sum + size, 0);
  expect(scripts.length).toBeGreaterThan(0);
  expect(total).toBeLessThan(150 * 1024);
});

test("Back from an external entry stays in Ruken in any language", async ({ page }) => {
  await plugInPad(page);
  await page.goto("data:text/html,Outside");
  await openApp(page, "/privacy");
  await page.locator("[data-pad-back]").evaluate((el) => el.setAttribute("aria-label", "Volver"));
  await pressPad(page, PAD.b);
  await expect(page).toHaveURL(/\/feed$/);
});
