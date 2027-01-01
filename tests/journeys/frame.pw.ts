// The app's frame (spec slice 1, criteria 3, 4 and 13; reference: Game Pass, as the feed-a-reels.html frame): the
// first screen at every layout, its fit measured from boxes, keys and the stand-in gamepad reaching every control,
// fonts from the app's own address, the first load's script budget, and a page closed while it loads.
import { expect, test, type Page } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { countScript, FEED_SCRIPT_LIMIT } from "../support/first-load.ts";
import { hold } from "../support/hold.ts";
import { layoutProblems, viewportProblems } from "../support/layout.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot, presetConsent, tabKey } from "../support/phone.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

test("the frame opens Fresh with the top row, tabs and menu", async ({ page }) => {
  await openApp(page);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByRole("tablist")).toBeVisible();
  await expect(page.getByRole("tab", { name: words.feed.tabs.fresh })).toHaveAttribute("aria-selected", "true");
  const menu = page.getByRole("navigation", { name: words.menu.label });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link", { name: words.menu.feed })).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle(words.wordmark.title);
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
        ring:
          el.matches(":focus-visible") &&
          [el, el.parentElement].some(node => node && getComputedStyle(node).outlineStyle !== "none"),
      };
    });
    if (focused === null || reached.includes(focused.name)) break;
    expect(focused.ring, `the ring shows on "${focused.name}"`).toBe(true);
    reached.push(focused.name);
  }
  const shown = await page
    .locator("dialog[open] :is(button:enabled, input:enabled, a[href]):visible")
    .evaluateAll(all => all.map(el => el.id || el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName));
  expect(reached.sort()).toEqual(shown.sort());

  // A press with the pointer shows no ring.
  await page.getByRole("button", { name: words.language.button }).click();
  const ringAfterClick = await page.evaluate(() => {
    const el = document.activeElement;
    return el instanceof HTMLElement && el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none";
  });
  expect(ringAfterClick).toBe(false);
});

// One pixel to the point: the walk asks only where the focus goes, and at a tablet's double density WebKit on CI spent
// its two minutes drawing the feed behind the sheet.
test.describe(() => {
  test.use({ deviceScaleFactor: 1 });
  test("the stand-in gamepad reaches every control", async ({ page }) => {
    await plugInPad(page);
    await openApp(page, "/sign-in");
    await pageHasSettled(page, "[data-sheet=signin]");
    await padReachesEverything(page);
    const keyboard = page.getByRole("group", { name: words.keyboard.label });
    for (const [selector, layout] of [
      ["input[type=tel]", "numbers"],
      ["input[type=password]", "letters"],
    ] as const) {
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
});

test("the gamepad's middle button and Gamepad help open the help card, and B or Close shuts it", async ({ page }) => {
  await plugInPad(page);
  // A staff address that isn't there keeps the app's own frame for a visitor, with one button in it.
  await openApp(page, "/staff/missing");
  // The pad is read by the page's script, so a press before it has started is not seen.
  await pageHasSettled(page);
  const card = page.getByRole("dialog", { name: words.pad.helpTitle });
  const focusedName = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el instanceof HTMLElement && el !== document.body
        ? (el.getAttribute("aria-label") ?? el.innerText.trim())
        : null;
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
  expect(await card.locator(".top").evaluate(el => parseFloat(getComputedStyle(el).paddingLeft))).toBeLessThan(60);
  const close = card.getByRole("button", { name: words.common.close });
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await close.tap();
  else await close.click();
  await expect(card).toBeHidden();
});

test("a card whose code is still on its way opens when it arrives, and shutting it gives the focus back", async ({
  page,
}) => {
  let arrive = () => {};
  const held = new Promise<void>(done => (arrive = done));
  await openApp(page, "/staff/missing");
  await pageHasSettled(page);
  await page.route(/\/_app\/immutable\/.+\.js$/, async route => {
    await held;
    await route.continue();
  });
  const language = page.getByRole("button", { name: words.language.button });
  // With a key: Safari on a Mac gives a button pressed with the mouse no focus, so there would be none to give back.
  await language.press("Enter");
  const card = page.getByRole("dialog", { name: words.language.button });
  await expect(card).toHaveCount(0);
  arrive();
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(language).toBeFocused();
});

test("a card whose code doesn't come still answers the press", async ({ page }) => {
  await openApp(page, "/staff/missing");
  const code = /\/_app\/immutable\/.+\.js$/;
  await page.route(code, route => route.abort());
  await page.getByRole("button", { name: words.language.button }).click();
  await expect(page.getByText(words.list.didntLoad)).toBeVisible();
  await page.unroute(code);
  await page.getByRole("button", { name: words.common.tryAgain }).click();
  await expect(page.getByRole("dialog", { name: words.language.button })).toBeVisible();
});

test("a card whose code went away with an update opens the new page", async ({ page }) => {
  await openApp(page, "/staff/missing");
  const code = /\/_app\/immutable\/.+\.js$/;
  await page.route(code, route => route.abort());
  await page.route("**/_app/version.json", route => route.fulfill({ json: { version: "the one after" } }));
  await page.getByRole("button", { name: words.language.button }).click();
  const again = page.getByRole("button", { name: words.common.tryAgain });
  await expect(again).toBeVisible();
  await page.unroute(code);
  const opened = page.waitForEvent("domcontentloaded");
  await again.click();
  await opened;
  await expect(again).toHaveCount(0);
});

test("signed out, You goes to the sign-in page when its card can't come", async ({ page }) => {
  await openApp(page, "/staff/missing");
  await page.route(/\/_app\/immutable\/.+\.js$/, route => route.abort());
  await page.getByRole("link", { name: words.menu.you, exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=(\/|%2F)me$/);
});

test("a page closed while it loads opens ready next time", async ({ context }) => {
  const leaving = await context.newPage();
  await leaving.goto("/", { waitUntil: "commit" });
  await leaving.close();
  const page = await context.newPage();
  await openApp(page);
  await expect(pageRoot(page)).toHaveAttribute("data-state", "ready");
});

test("a page that takes its time lights its place at once and says that it's coming", async ({ page }) => {
  await openApp(page, "/inbox");
  const menu = page.getByRole("navigation", { name: words.menu.label });
  const studio = menu.getByRole("link", { name: words.menu.studio, exact: true });
  const way = page.getByRole("progressbar", { name: words.common.loading });
  const ask = await hold(page, "**/studio/__route.js");
  const data = await hold(page, "**/studio/__data.json*");
  await studio.click();
  await ask.asked;
  await expect(studio).toHaveClass(/\bon\b/);
  await ask.release();
  await data.asked;
  await expect(way).toBeVisible();
  await expect(studio).toHaveClass(/\bon\b/);
  await data.release();
  await expect(page).toHaveURL(/\/studio/);
  await expect(way).toHaveCount(0);
});
test("a page that couldn't be asked for says so, and Try again opens it", async ({ page }) => {
  await openApp(page, "/inbox");
  const address = "**/studio/__route.js";
  await page.route(address, route => route.abort());
  const menu = page.getByRole("navigation", { name: words.menu.label });
  await menu.getByRole("link", { name: words.menu.studio, exact: true }).click();
  await expect(page.getByText(words.list.didntLoad)).toBeVisible();
  await page.unroute(address);
  const again = page.getByRole("button", { name: words.common.tryAgain, exact: true });
  await again.click();
  await expect(page).toHaveURL(/\/studio/);
  await expect(again).toHaveCount(0);
});
/** A page gets lost, and the browser says so as Safari does, without the address. */
const loseUnnamed = (page: Page) =>
  page.evaluate(() => {
    const reason = new TypeError("Importing a module script failed."),
      promise = Promise.reject(reason);
    promise.catch(() => {});
    dispatchEvent(new PromiseRejectionEvent("unhandledrejection", { promise, reason }));
  });
test("a lost page that the browser doesn't name still gets its Try again", async ({ page }) => {
  for (const [from, to, press] of [
    ["/inbox", "/studio", (page: Page) => page.getByRole("link", { name: words.menu.studio, exact: true })],
    ["/g/test-orbit-hop", "/search", (page: Page) => page.getByRole("button", { name: "Cozy" })],
  ] as const) {
    await openApp(page, from);
    const ask = await hold(page, `**${to}/__route.js`);
    await press(page).click();
    await ask.asked;
    const again = page.getByRole("button", { name: words.common.tryAgain, exact: true });
    // It gets lost the second time as well.
    for (let time = 0; time < 2; time++) {
      await loseUnnamed(page);
      await expect(again).toBeVisible();
      await again.click();
      await expect(again).toHaveCount(0);
    }
    await ask.release();
    await expect(page).toHaveURL(url => url.pathname === to);
  }
});
test("a lost page gets its Try again after a game's page put the clip under it", async ({ page }) => {
  await presetConsent(page);
  // A link from elsewhere often brings a search of its own.
  for (const from of ["/g/test-orbit-hop", "/g/test-orbit-hop?utm_source=chat"]) {
    const clip = await hold(page, "**/g/test-orbit-hop/__route.js");
    // WebKit counts the page as loading for as long as the clip's address is held.
    await page.goto(from, { waitUntil: "commit" });
    await waitForState(pageRoot(page), "ready");
    await clip.asked;
    const ask = await hold(page, "**/search/__route.js");
    await page.getByRole("button", { name: "Cozy" }).click();
    await ask.asked;
    await clip.release();
    await page.waitForFunction(() => JSON.stringify(history.state).includes("shared"));
    await loseUnnamed(page);
    const again = page.getByRole("button", { name: words.common.tryAgain, exact: true });
    await expect(again).toBeVisible();
    await again.click();
    await ask.release();
    await expect(page).toHaveURL(url => url.pathname === "/search");
    await expect(again).toHaveCount(0);
  }
});
test("fonts come from the app's own address", async ({ page, baseURL }) => {
  const fonts: string[] = [];
  page.on("request", request => {
    if (request.resourceType() === "font") fonts.push(request.url());
  });
  await openApp(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const origin = new URL(baseURL ?? "").origin;
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.filter(url => new URL(url).origin !== origin)).toEqual([]);
});

test("the app's own script on first load is under 125 KB compressed", async ({ page }) => {
  const script = countScript(page);
  await openApp(page);
  await waitForState(page.locator("[data-current=true] .clip"), "playing");
  const total = await script();
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThan(FEED_SCRIPT_LIMIT);
});

test("the gamepad's help card has its drawing before anyone asks, so it opens whole with no connection", async ({
  page,
  context,
}) => {
  await plugInPad(page);
  await openApp(page, "/privacy");
  await pageHasSettled(page);
  const figure = page.locator("figure[data-drawing]");
  await expect(figure).toHaveAttribute("data-drawing", "here");
  await context.setOffline(true);
  await pressPad(page, PAD.home);
  await expect(page.getByRole("dialog", { name: words.pad.helpTitle })).toBeVisible();
  await expect(figure.locator(".art path").first()).toBeVisible();
  await expect(figure.locator(".art .gp-dim").first()).toBeAttached();
});

test("the gamepad's help card opens at once with its labels while its drawing is still coming", async ({ page }) => {
  let arrive = () => {};
  const held = new Promise<void>(done => (arrive = done));
  await page.route(/\/gamepad\.[^/]+\.svg$/, async route => {
    await held;
    await route.continue();
  });
  await plugInPad(page);
  await openApp(page);
  await pageHasSettled(page);
  await pressPad(page, PAD.home);
  const card = page.getByRole("dialog", { name: words.pad.helpTitle });
  await expect(card.getByText(words.pad.jobs.scroll, { exact: true })).toBeVisible();
  const figure = card.locator("figure");
  await expect(figure).toHaveAttribute("data-drawing", "coming");
  // The card rises on a phone: measure it at rest, so only the drawing could move it.
  await pageHasSettled(page);
  const before = await figure.boundingBox();
  arrive();
  await expect(figure.locator(".art path").first()).toBeVisible();
  expect(await figure.boundingBox()).toEqual(before);
});

test("an open gamepad help card that missed its drawing gets it when the connection returns", async ({
  page,
  context,
}) => {
  const drawing = /\/gamepad\.[^/]+\.svg$/;
  await page.route(drawing, route => route.abort());
  const missed = page.waitForEvent("requestfailed", request => drawing.test(request.url()));
  await plugInPad(page);
  await openApp(page, "/privacy");
  await missed;
  await context.setOffline(true);
  await page.unroute(drawing);
  await pressPad(page, PAD.home);
  const figure = page.getByRole("dialog", { name: words.pad.helpTitle }).locator("figure");
  await expect(figure).toHaveAttribute("data-drawing", "coming");
  await context.setOffline(false);
  await expect(figure.locator(".art path").first()).toBeVisible();
});

test("Back from an external entry stays in Ruken in any language", async ({ page }) => {
  await plugInPad(page);
  await page.goto("data:text/html,Outside");
  await openApp(page, "/search");
  await page.locator("[data-pad-back]").evaluate(el => el.setAttribute("aria-label", "Volver"));
  await pressPad(page, PAD.b);
  await expect(page).toHaveURL(/\/feed$/);
});
