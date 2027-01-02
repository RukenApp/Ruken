// Home on ruken.io in the built app (public pages spec, Unit 7; public.html #home), at every layout. The stories cover
// what a visitor can press; here the server draws it, with a game, with none, and with a database that is down or silent.
import { readdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { rukenGames } from "../../src/features/games/ruken-games.ts";
import { words as makerPages } from "../../src/lib/words/makerpages/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as site } from "../../src/lib/words/public/en.ts";
import { socials } from "../../src/features/pages/socials.ts";
import { HOME_GAME } from "../support/home-game.ts";
import { focused, layoutProblems } from "../support/layout.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { openApp, pageRoot, tabKey } from "../support/phone.ts";
import { player } from "../support/playing.ts";
import { catchPostHog, toSentry } from "../support/stand-ins.ts";
import { pageHasSettled, waitForState } from "../support/wait.ts";

const w = site.home;
/** Every language Home has its words in. */
const LANGUAGES = readdirSync(new URL("../../src/lib/words/public/", import.meta.url))
  .map(file => file.replace(".ts", ""))
  .filter(name => !["index", "shape"].includes(name));
const DATABASE_DOWN = "http://localhost:4174/",
  DATABASE_SILENT = "http://localhost:4176/";
const PLAY = "/play/" + HOME_GAME.slug;
const home = (page: Page) => page.locator("[data-home]");
const clip = (page: Page) => home(page).locator("[data-clip]");
const link = (page: Page, name: string) => home(page).getByRole("link", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog", { name: words.signInAsk.title });

async function open(page: Page, state: "game" | "none", address = "/") {
  await openApp(page, address);
  await waitForState(home(page), state);
  await pageHasSettled(page);
}

test("a stranger reads what Ruken is, sees the game picked for today and presses Play", async ({ page }) => {
  const response = await page.request.get("/");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  await open(page, "game");
  await expect(page).toHaveTitle("Ruken - The Everyday Console");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(w.headline + " " + w.anywhere);
  await expect(home(page).locator("h2:visible")).toHaveText([
    new RegExp(`^(${w.today}|${w.pick})$`),
    w.good,
    w.soon.title,
    w.cost.title,
    w.apps.title,
  ]);
  await expect(home(page).getByRole("heading", { level: 3, name: HOME_GAME.name })).toBeVisible();
  // The card Play opens says what it costs too, and it is in the page while it is shut.
  for (const line of [HOME_GAME.oneLine, w.by(HOME_GAME.maker), w.terms])
    await expect(home(page).getByText(line, { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(home(page).getByRole("listitem")).toHaveCount(rukenGames.length);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  expect(await layoutProblems(page)).toEqual([]);

  await link(page, w.play).click();
  await expect(card(page)).toBeVisible();
  await card(page).getByRole("button", { name: words.common.signIn, exact: true }).click();
  await expect(page).toHaveURL("/sign-in?next=" + encodeURIComponent(PLAY));
});

test("the picked game's clip comes from the site's own files and plays without its sound", async ({ page }) => {
  await open(page, "game");
  await clip(page).scrollIntoViewIfNeeded();
  await expect(clip(page)).toHaveAttribute("data-clip", "player");
  const video = clip(page).locator("video");
  await expect(video).toHaveJSProperty("muted", true);
  await expect(video).toHaveJSProperty("paused", false);
});

test("Ruken's own apps never show Home: opening it and pressing Ruken's name both lead to the feed", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.assign(window, { rukenApp: Object.freeze({ kind: "phone", system: "android", version: "0.1.0" }) });
  });
  await openApp(page, "/about");
  await openApp(page, "/");
  await expect(page).toHaveURL("/feed");
  await pageHasSettled(page);
  await page.goBack();
  await expect(page).toHaveURL("/about");
  await pageHasSettled(page);
  await page.locator("[data-public-frame] :is(header.top .where a, a.mark)").filter({ visible: true }).first().click();
  await expect(page).toHaveURL("/feed");
  await expect(home(page)).toHaveCount(0);
});

test("a signed-in person opening ruken.io lands on the feed", async ({ page }) => {
  const account = await player(page);
  try {
    const response = await page.request.get("/", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/feed");
    expect(response.headers()["cache-control"]).toBe("private, no-store");
    await openApp(page, "/");
    await expect(page).toHaveURL("/feed");
  } finally {
    await account.cleanup();
  }
});

test("a signed-in person presses Ruken in the feed's menu, sees Home, and plays from there without being asked to sign in", async ({
  page,
}) => {
  const account = await player(page);
  try {
    await openApp(page, "/feed");
    const mark = page.locator("nav.menu").getByRole("link", { name: "Ruken", exact: true });
    // Only a computer's menu has room for Ruken's name.
    if (await mark.isVisible()) await mark.click();
    else await openApp(page, "/?home");
    await expect(page).toHaveURL("/?home");
    await waitForState(home(page), "game");
    await pageHasSettled(page);
    await expect(home(page).getByText(w.terms, { exact: true })).toHaveCount(0);
    expect(await layoutProblems(page)).toEqual([]);
    await page.goto("/about");
    await expect(page.getByRole("link", { name: "Ruken", exact: true }).filter({ visible: true })).toHaveAttribute(
      "href",
      "/?home",
    );
    await page.goto("/?home");
    await waitForState(home(page), "game");
    await link(page, w.play).click();
    await expect(page).toHaveURL(new RegExp(PLAY));
    await expect(card(page)).toHaveCount(0);
  } finally {
    await account.cleanup();
  }
});

test("Home stands with no game when the database is down or never answers", async ({ page }) => {
  for (const address of [DATABASE_DOWN, DATABASE_SILENT]) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(200);
    await open(page, "none", address);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(home(page).locator("[data-pick]")).toHaveCount(0);
    await expect(home(page).getByRole("listitem")).toHaveCount(rukenGames.length);
    await expect(link(page, w.watch)).toHaveAttribute("href", "/feed");
    expect(await layoutProblems(page), address).toEqual([]);
  }
});

test("Home's blue button is on the first screen at every size, with a game and with none", async ({ page }) => {
  const own = page.viewportSize()!;
  for (const [address, state, name] of [
    ["/", "game", w.play],
    [DATABASE_DOWN, "none", w.watch],
  ] as const) {
    await page.setViewportSize(own);
    await open(page, state, address);
    const main = home(page).locator("[data-pad-first]:visible");
    await expect(main).toHaveCount(1);
    await expect(main).toHaveText(name);
    await expect(main).toHaveCSS("background-color", "rgb(0, 110, 184)");
    await expect(main).toBeInViewport({ ratio: 1 });
    for (const [width, height] of [
      [1024, 640],
      [1080, 660],
      [1133, 590],
      [1024, 520],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(main, `${width}x${height}`).toBeInViewport({ ratio: 1 });
    }
  }
});

test("Play is on the first screen, and nothing runs off the side, in every language", async ({ page, baseURL }) => {
  for (const language of LANGUAGES) {
    await page.context().addCookies([{ name: "rk_lang", value: language, url: baseURL! }]);
    await open(page, "game");
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(home(page).locator("[data-pad-first]:visible"), language).toBeInViewport({ ratio: 1 });
    expect(await layoutProblems(page), language).toEqual([]);
  }
});

test("keys reach everything on Home, and nothing hides under a bar", async ({ page }) => {
  // With less motion the clip waits for a press, so its controls don't come while the keys go round.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "game");
  await expect(clip(page)).toHaveAttribute("data-clip", "asks");
  const names = (await home(page).locator(":is(a, button):visible").allTextContents()).map(name => name.trim());
  expect(names).toEqual(expect.arrayContaining([w.playClip, w.play, w.choose, w.send]));
  const stops = await page.locator(":is(a, button, summary):visible").count();
  for (const back of [false, true]) {
    if (back) await page.locator("footer a").last().focus();
    const seen = [];
    for (let i = 0; i <= stops; i++) {
      await page.keyboard.press(back ? tabKey(page).replace("Tab", "Shift+Tab") : tabKey(page));
      seen.push(await focused(page));
    }
    expect(seen.filter(({ hidden }) => hidden)).toEqual([]);
    expect(
      seen
        .filter(({ inPage }) => inPage)
        .map(({ name }) => name)
        .slice(0, names.length),
    ).toEqual(back ? [...names].reverse() : names);
  }
});

test("a gamepad's first press on Home lands on Play, and Choose asks to sign in", async ({ page }) => {
  await plugInPad(page);
  await open(page, "game");
  await pressPad(page, PAD.down);
  await expect(link(page, w.play)).toBeFocused();
  await pressPad(page, PAD.a);
  await expect(card(page)).toBeVisible();
  await pressPad(page, PAD.b);
  await expect(card(page)).toBeHidden();
  await expect(link(page, w.play)).toBeFocused();
});

test("a stranger goes from Home to How we choose, and a maker to For makers", async ({ page }) => {
  for (const [name, path, title] of [
    [w.choose, "/how-we-choose", makerPages.choose.headline],
    [w.send, "/for-makers", makerPages.makers.headline],
  ] as const) {
    await open(page, "game");
    await link(page, name).last().click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  }
});

test("every link on Home, in its menu and in its foot goes somewhere", async ({ page }) => {
  await open(page, "game");
  const links = await page
    .locator('[data-public-frame] a:not([href^="#"])')
    .evaluateAll(all => all.map(a => a.getAttribute("href")!));
  // Ruken's pages on other sites are in the foot, and a test doesn't leave the site.
  expect(links.filter(href => !href.startsWith("/"))).toEqual(socials.map(({ href }) => href));
  expect(links).toEqual(
    expect.arrayContaining([PLAY, "/how-we-choose", "/for-makers", "/feed", "/join", "/changelog", "/terms"]),
  );
  for (const href of new Set(links.filter(href => href.startsWith("/"))))
    expect((await page.request.get(href)).ok(), href).toBe(true);
});

test("Home still fits a phone with words at twice their size", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const [address, state] of [
    ["/", "game"],
    [DATABASE_DOWN, "none"],
  ] as const) {
    await open(page, state, address);
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await layoutProblems(page), state).toEqual([]);
  }
});

test("a new visitor is tracked by nothing until they choose", async ({ context }) => {
  const posthog = await catchPostHog(context);
  const reports: string[] = [];
  context.on("request", request => {
    if (toSentry(request)) reports.push(request.url());
  });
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

test("Home is there to read and press before its script comes", async ({ page, context }) => {
  await context.route(/\.js(\?|$)/, () => {
    /* It never comes. */
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("[data-opening]")).toHaveCount(0);
  await expect(pageRoot(page)).toHaveAttribute("data-state", "loading");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await link(page, w.play).click();
  await expect(page).toHaveURL(/\/sign-in\?next=/);
});

test("the feed shows what the server drew under a thin line until its script comes, and Ruken's own apps show the whole opening screen", async ({
  page,
  context,
}) => {
  await context.route(/\.js(\?|$)/, () => {
    /* It never comes. */
  });
  const opening = page.locator("[data-opening]");
  await page.goto("/feed", { waitUntil: "commit" });
  await expect(opening).toHaveAttribute("data-state", "opening");
  await expect(page.locator("[data-page] h1").first()).toBeVisible();
  const { width, height } = page.viewportSize()!;
  await expect.poll(async () => (await opening.locator(".bar").boundingBox())?.width).toBe(width);
  expect((await opening.boundingBox())!.height).toBeLessThan(10);
  await page.addInitScript(() => {
    Object.assign(window, { rukenApp: Object.freeze({ kind: "phone", system: "android", version: "0.1.0" }) });
  });
  await page.goto("/feed", { waitUntil: "commit" });
  await expect(opening).toHaveAttribute("data-state", "opening");
  await expect.poll(async () => (await opening.boundingBox())?.height).toBe(height);
});
